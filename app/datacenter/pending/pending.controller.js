(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .controller('DcimPendingCtrl', DcimPendingCtrl)
    ;

  /**
   * Everything pending (racks + rack items), one panel per datacenter, sorted by expected date (API order).
   *
   * @ngInject
   */
  function DcimPendingCtrl(Api, Permission, SlotModal, Alert, DcimGeometry, DCIM_TYPE_LABELS, $state, $stateParams, $q) {
    var vm = this;

    vm.groups = [];
    vm.loaded = false;
    vm.canEdit = false;
    vm.typeLabels = DCIM_TYPE_LABELS;
    vm.etaLabel = etaLabel;
    vm.where = where;
    vm.show = show;
    vm.edit = edit;
    vm.markInstalled = markInstalled;

    Permission.map().then(function (map) {
      vm.canEdit = !!_.get(map, 'datacenter.racks.write');
    });
    load();

    function load() {
      var params = $stateParams.datacenter ? {datacenter: $stateParams.datacenter} : {};

      return Api.all('pending').getList(params).then(function (rows) {
        var groups = [];
        _.each(rows, function (row) {
          var group = _.find(groups, {id: row.datacenter.id});
          if (!group) {
            groups.push(group = {id: row.datacenter.id, name: row.datacenter.name, rows: []});
          }
          group.rows.push(row);
        });
        vm.groups = groups;
        vm.loaded = true;
      });
    }

    function etaLabel(row) {
      if (!row.expected_on) {
        return 'no date';
      }
      var p = row.expected_on.split('-');
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      var days = Math.round((new Date(+p[0], p[1] - 1, +p[2]) - today) / 86400000);

      if (days < 0) {
        return 'overdue ' + (-days) + 'd';
      }

      return days === 0 ? 'today' : 'in ' + days + 'd';
    }

    function where(row) {
      return row.kind === 'rack'
        ? 'whole rack'
        : DcimGeometry.range(row.u, row.size) + ' · ' + (row.face === 'back' ? 'rear' : 'front') + ' · ' + row.depth;
    }

    function show(row) {
      $state.go('app.datacenter.rack.view', row.kind === 'item' ? {id: row.rack.id, hl: row.id} : {id: row.rack.id});
    }

    function edit(row) {
      if (row.kind === 'rack') {
        return $state.go('app.datacenter.rack.edit', {id: row.rack.id});
      }

      $q.all([
        Api.one('rack/' + row.rack.id).get(),
        Api.all('rack/' + row.rack.id + '/item').getList({per_page: 200}),
      ]).then(function (res) {
        var item = _.find(res[1], {id: row.id});

        return item && SlotModal.open(res[0], res[1], item, false);
      }).then(load);
    }

    function markInstalled(row) {
      Api.all('pending/' + row.kind + '/' + row.id + '/installed').post({}).then(function () {
        Alert.success(row.label + ' marked installed.');

        return load();
      });
    }
  }
})();
