(function () {
  'use strict';

  var TYPES = ['server', 'switch', 'patch', 'fiber', 'pdu', 'ups', 'kvm', 'storage', 'shelf', 'drawer', 'blank', 'reservation'];
  var LINKABLE = ['server', 'switch'];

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
  function SlotModalCtrl(rack, items, item, isNew, Api, Select, DcimGeometry, DCIM_TYPE_LABELS, $uibModalInstance) {
    var modal = this;
    var $items = Api.all('rack/' + rack.id + '/item');

    modal.rack = rack;
    modal.isNew = isNew;
    modal.types = TYPES;
    modal.typeLabels = DCIM_TYPE_LABELS;
    modal.error = null;
    modal.input = {
      type: item.type || 'server',
      name: item.name || '',
      u: item.u,
      size: item.size || 1,
      depth: item.depth || 'half',
      face: item.face || 'front',
      power_watts: item.power_watts || null,
      pending: !!item.pending,
      expected_on: item.expected_on ? new Date(item.expected_on + 'T00:00:00') : null,
      reference: item.reference || '',
    };
    modal.device = null;
    modal.selects = {
      server: Select('server'),
      'switch': Select('switch'),
    };

    modal.linkable = linkable;
    modal.rangeLabel = rangeLabel;
    modal.onTypeChange = onTypeChange;
    modal.onDeviceChange = onDeviceChange;
    modal.submit = submit;
    modal.remove = remove;

    if (item.device && !item.device.hidden && item.device.id) {
      modal.selects[item.device.type].selected = {id: item.device.id, name: item.device.name, nickname: item.device.name};
    }

    function linkable() {
      return LINKABLE.indexOf(modal.input.type) !== -1;
    }

    function rangeLabel() {
      return modal.input.u && modal.input.size
        ? DcimGeometry.range(+modal.input.u, +modal.input.size) + ' · ' + (modal.input.face === 'back' ? 'rear' : 'front')
        : '';
    }

    function onTypeChange() {
      if (modal.input.type === 'reservation') {
        modal.input.pending = true;
      }
    }

    function onDeviceChange(type) {
      var selected = modal.selects[type].selected;
      if (selected && !modal.input.name) {
        modal.input.name = selected.nickname || selected.name || '';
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
      data.u = +data.u;
      data.size = +data.size;
      data.pending = data.type === 'reservation' || !!data.pending;
      data.expected_on = data.pending && d
        ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
        : null;
      data.reference = data.pending ? data.reference || null : null;
      data.power_watts = data.power_watts === '' ? null : data.power_watts;
      data.device = selectedDevice();

      return data;
    }

    function pad(n) {
      return n < 10 ? '0' + n : '' + n;
    }

    function submit() {
      var data = getData();
      modal.error = null;

      if (!data.u || !data.size || data.u < 1 || data.u + data.size - 1 > rack.units) {
        modal.error = 'Must fit between U1 and U' + rack.units + '.';

        return;
      }

      var other = DcimGeometry.conflict(_.assign({id: item.id}, data), items);
      if (other) {
        modal.error = 'Overlaps ' + other.name + ' (' + DcimGeometry.range(other.u, other.size) + ', ' +
          other.depth + ' depth, ' + (other.face === 'back' ? 'rear' : 'front') + ').';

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
      modal.error = messages.length ? messages[0].text : 'Could not save this slot.';
    }
  }
})();
