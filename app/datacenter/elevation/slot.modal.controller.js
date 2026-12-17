(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .service('SlotModal', SlotModalService)
    .controller('SlotModalCtrl', SlotModalCtrl)
    ;

  /**
   * @ngInject
   */
  function SlotModalService($uibModal) {
    /**
     * @param rack   the rack (units)
     * @param items  the rack's current items (client-side conflict check)
     * @param item   existing item, or a draft {face, u, size, type?, device?} when isNew
     * @return Promise resolved when an item was saved or removed
     */
    this.open = function (rack, items, item, isNew) {
      return $uibModal.open({
        templateUrl: 'app/datacenter/elevation/slot.modal.html',
        controller: 'SlotModalCtrl',
        controllerAs: 'modal',
        bindToController: true,
        resolve: {
          rack: _.constant(rack),
          items: _.constant(items),
          item: _.constant(item),
          isNew: _.constant(isNew),
        },
      }).result;
    };
  }

  /**
   * @ngInject
   */
  function SlotModalCtrl(rack, items, item, isNew, Api, Select, DcimGeometry, DcimOptions, $translate, $uibModalInstance) {
    var modal = this;
    var $items = Api.all('rack/' + rack.id + '/item');

    modal.rack = rack;
    modal.isNew = isNew;
    modal.types = [];
    modal.allTypes = [];
    modal.zeroUTypes = [];
    modal.rails = ['left', 'right'];
    modal.linkableTypes = [];
    // A server the admin cannot view stays linked: `device` is left out of the PATCH.
    modal.hiddenDevice = !isNew && item.device && item.device.hidden ? item.device : null;
    modal.error = null;
    modal.input = {
      type: item.type || 'server',
      name: item.name || '',
      u: item.u,
      size: item.size === 0 ? 0 : item.size || 1,
      depth: item.depth || 'half',
      face: item.face || 'front',
      rail: item.rail || 'left',
      power_watts: item.power_watts || null,
      pending: !!item.pending,
      expected_on: item.expected_on ? new Date(item.expected_on + 'T00:00:00') : null,
      reference: item.reference || '',
    };
    // 'u' = in U space, 'zero' = 0U on a side rail (size 0, no u/depth).
    modal.mount = modal.input.size === 0 ? 'zero' : 'u';
    modal.device = null;
    modal.overBudget = overBudget;
    modal.onMountChange = onMountChange;
    modal.selects = {
      server: Select('server'),
      'switch': Select('switch'),
    };

    DcimOptions.get().then(function (options) {
      modal.allTypes = options.types;
      modal.zeroUTypes = options.zero_u_types || [];
      modal.rails = options.rails || modal.rails;
      modal.linkableTypes = options.linkable;
      syncTypes();
    });

    modal.linkable = linkable;
    modal.rangeLabel = rangeLabel;
    modal.onTypeChange = onTypeChange;
    modal.submit = submit;
    modal.remove = remove;

    if (item.device && !item.device.hidden && item.device.id) {
      modal.selects[item.device.type].selected = {id: item.device.id, name: item.device.name, nickname: item.device.name};
    }

    // Projected committed watts when saving would exceed the rack's budget, else null. Over budget is allowed (spec §4.2).
    function overBudget() {
      var stats = rack.stats || {};
      if (stats.power_budget_watts === null || stats.power_budget_watts === undefined) {
        return null;
      }
      var projected = (stats.power_committed_watts || 0)
        - (isNew ? 0 : (+item.power_watts || 0))
        + (+modal.input.power_watts || 0);

      return projected > stats.power_budget_watts ? projected : null;
    }

    function syncTypes() {
      modal.types = modal.mount === 'zero' ? modal.zeroUTypes : modal.allTypes;
    }

    function onMountChange() {
      if (modal.mount === 'zero') {
        modal.input.size = 0;
        if (modal.zeroUTypes.indexOf(modal.input.type) === -1) {
          modal.input.type = modal.zeroUTypes[0] || 'pdu';
        }
      } else {
        modal.input.size = 1;
        modal.input.u = modal.input.u || 1;
        modal.input.depth = modal.input.depth || 'half';
      }
      syncTypes();
    }

    function linkable() {
      return modal.mount !== 'zero' && modal.linkableTypes.indexOf(modal.input.type) !== -1;
    }

    function rangeLabel() {
      if (modal.mount === 'zero') {
        return '0U · ' + $translate.instant('datacenter.rail.' + modal.input.rail) + ' · ' + $translate.instant('datacenter.face.' + modal.input.face);
      }

      return modal.input.u && modal.input.size
        ? DcimGeometry.range(+modal.input.u, +modal.input.size) + ' · ' + $translate.instant('datacenter.face.' + modal.input.face)
        : '';
    }

    function onTypeChange() {
      if (modal.input.type === 'reservation') {
        modal.input.pending = true;
      }
    }

    function selectedDevice() {
      if (!linkable()) {
        return null;
      }
      var selected = modal.selects[modal.input.type].selected;

      return selected ? {type: modal.input.type, id: selected.id} : null;
    }

    function getData() {
      var data = _.clone(modal.input);
      var d = data.expected_on;
      if (modal.mount === 'zero') {
        data.size = 0;
        data.u = null;
        data.depth = null;
      } else {
        data.u = +data.u;
        data.size = +data.size;
        data.rail = null;
      }
      data.pending = data.type === 'reservation' || !!data.pending;
      data.expected_on = data.pending && d
        ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
        : null;
      data.reference = data.pending ? data.reference || null : null;
      data.power_watts = data.power_watts === '' ? null : data.power_watts;
      if (!modal.hiddenDevice) {
        data.device = selectedDevice();
      }

      return data;
    }

    function pad(n) {
      return n < 10 ? '0' + n : '' + n;
    }

    function submit() {
      var data = getData();
      modal.error = null;

      if (data.size !== 0 && (!data.u || !data.size || data.u < 1 || data.u + data.size - 1 > rack.units)) {
        modal.error = $translate.instant('datacenter.ERROR_OUT_OF_BOUNDS', {units: rack.units});

        return;
      }

      var other = DcimGeometry.conflict(_.assign({id: item.id}, data), items);
      if (other) {
        modal.error = $translate.instant('datacenter.ERROR_OVERLAPS', {
          name: other.name,
          range: DcimGeometry.range(other.u, other.size),
          depth: $translate.instant('datacenter.depth.' + other.depth),
          face: $translate.instant('datacenter.face.' + other.face),
        });

        return;
      }

      var request = isNew ? $items.post(data) : Api.one('rack/' + rack.id + '/item/' + item.id).patch(data);
      request.then($uibModalInstance.close).catch(showError);
    }

    function remove() {
      Api.one('rack/' + rack.id + '/item/' + item.id).remove()
        .then($uibModalInstance.close)
        .catch(showError);
    }

    function showError(response) {
      var messages = ((response || {}).data || {}).messages || [];
      modal.error = messages.length ? messages[0].text : $translate.instant('datacenter.slot.SAVE_FAILED');
    }
  }
})();
