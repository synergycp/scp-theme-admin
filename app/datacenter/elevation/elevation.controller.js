(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .controller('RackViewCtrl', RackViewCtrl)
    ;

  /**
   * Rack elevation: front, U ruler with depth profile, rear; side panel with details, height, status, suggestions.
   *
   * @ngInject
   */
  function RackViewCtrl(Api, Permission, SlotModal, DcimOptions, Alert, DcimDownload, $translate, $state, $stateParams, $timeout, $element, $q) {
    var vm = this;
    var rackId = $stateParams.id;

    vm.rack = null;
    vm.exportCsv = function () {
      return DcimDownload.exportCsv({rack: vm.rack.id}, vm.rack.name);
    };
    vm.items = [];
    vm.highlight = $stateParams.hl ? +$stateParams.hl : null;
    vm.slot = parseSlot($stateParams.slot);
    vm.canEdit = false;
    vm.maxUnits = null;
    vm.refresh = 0;
    vm.height = {units: null, error: null};
    vm.status = {input: {}, error: null};

    vm.selectItem = selectItem;
    vm.editItem = editItem;
    vm.selectRange = selectRange;
    vm.place = place;
    vm.addZeroU = addZeroU;
    vm.applyHeight = applyHeight;
    vm.saveStatus = saveStatus;
    vm.markInstalled = markInstalled;

    var perms = Permission.map().then(function (map) {
      vm.canEdit = !!_.get(map, 'datacenter.racks.write');
    });
    DcimOptions.get().then(function (options) {
      vm.maxUnits = options.max_units;
    });
    $q.all([load(), perms]).then(function () {
      scrollToHighlight();
      openProposedSlot();
    });

    function load() {
      return Api.one('rack/' + rackId).get().then(function (rack) {
        vm.rack = rack;
        vm.height.units = rack.units;
        vm.status.input = {
          pending: !!rack.pending,
          expected_on: rack.expected_on ? new Date(rack.expected_on + 'T00:00:00') : null,
          reference: rack.reference || '',
        };

        return Api.all('rack/' + rackId + '/item').getList({showall: 1});
      }).then(function (items) {
        vm.items = items;
        vm.refresh++;
      });
    }

    // ?slot=u,size,depth,face[,watts] from Find space.
    function parseSlot(param) {
      var p = (param || '').split(',');
      if (p.length < 4 || !(+p[0] >= 1) || !(+p[1] >= 1)) {
        return null;
      }

      return {u: +p[0], size: +p[1], depth: p[2], face: p[3], power_watts: p[4] ? +p[4] : null};
    }

    // ?place=1: open the slot editor on the proposed slot; the outline goes once it is placed.
    function openProposedSlot() {
      if (!vm.slot || !$stateParams.place || !vm.canEdit) {
        return;
      }
      SlotModal.open(vm.rack, vm.items, _.assign({type: 'server'}, vm.slot), true).then(function () {
        vm.slot = null;

        return load();
      });
    }

    function scrollToHighlight() {
      if (!vm.highlight) {
        return;
      }
      $timeout(function () {
        var el = $element[0].querySelector('.item[data-id="' + vm.highlight + '"]');
        el && el.scrollIntoView({block: 'center', behavior: 'smooth'});
      });
    }

    function selectItem(item) {
      if (item.device && !item.device.hidden && item.device.id) {
        $state.go(item.device.type === 'server' ? 'app.hardware.server.view.manage' : 'app.network.switch.view.manage', {id: item.device.id});

        return;
      }
      if (vm.canEdit) {
        editItem(item);
      }
    }

    function editItem(item) {
      SlotModal.open(vm.rack, vm.items, item, false).then(load);
    }

    function selectRange(face, u, size) {
      SlotModal.open(vm.rack, vm.items, {face: face, u: u, size: size, depth: 'half', type: 'server'}, true).then(load);
    }

    // 0U item (vertical PDU, cable manager) on a side rail.
    function addZeroU() {
      SlotModal.open(vm.rack, vm.items, {size: 0, type: 'pdu', face: 'back', rail: 'left'}, true).then(load);
    }

    function place(row) {
      SlotModal.open(vm.rack, vm.items, {
        type: 'server',
        size: 1,
        depth: 'half',
        face: 'front',
        device: {type: 'server', id: row.server.id, name: row.server.nickname},
      }, true).then(load);
    }

    function patchRack(data) {
      return Api.one('rack/' + rackId).patch(data).then(load);
    }

    function messageOf(response) {
      var messages = ((response || {}).data || {}).messages || [];

      return messages.length ? messages[0].text : $translate.instant('datacenter.elevation.SAVE_FAILED');
    }

    function applyHeight() {
      vm.height.error = null;
      patchRack({units: +vm.height.units}).catch(function (response) {
        vm.height.error = messageOf(response);
        vm.height.units = vm.rack.units;
      });
    }

    function saveStatus() {
      var input = vm.status.input;
      var d = input.expected_on;
      vm.status.error = null;
      patchRack({
        pending: !!input.pending,
        expected_on: input.pending && d ? ymd(d) : null,
        reference: input.pending ? input.reference || null : null,
      }).catch(function (response) {
        vm.status.error = messageOf(response);
      });
    }

    function ymd(d) {
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    }

    function markInstalled() {
      Api.all('pending/rack/' + rackId + '/installed').post({}).then(function () {
        Alert.success($translate.instant('datacenter.elevation.status.INSTALLED'));

        return load();
      });
    }
  }
})();
