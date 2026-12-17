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
  function DcimPendingCtrl(Api, Permission, SlotModal, Alert, DcimGeometry, $translate, $state, $stateParams, $q) {
    var vm = this;

    // Filter chips, most urgent first; "soon" = within SOON_DAYS.
    var SOON_DAYS = 7;

    vm.groups = [];
    vm.loaded = false;
    vm.canEdit = false;
    vm.buckets = ['all', 'overdue', 'soon', 'later', 'none'];
    vm.filter = 'all';
    vm.summary = {};
    vm.search = '';
    vm.matching = 0;
    vm.setFilter = setFilter;
    vm.apply = apply;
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
        var today = new Date();
        today.setHours(0, 0, 0, 0);

        _.each(rows, function (row) {
          var group = _.find(groups, {id: row.datacenter.id});
          if (!group) {
            groups.push(group = {id: row.datacenter.id, name: row.datacenter.name, rows: []});
          }
          setEta(row, today);
          group.rows.push(row);
        });
        _.each(groups, function (group) {
          group.overdue = _.filter(group.rows, {eta: 'overdue'}).length;
        });

        vm.groups = groups;
        vm.loaded = true;
        apply();
      });
    }

    function setFilter(key) {
      vm.filter = key;
      apply();
    }

    // Datacenter name search first, then the ETA chip; chip counts follow the search.
    function apply() {
      var term = (vm.search || '').trim().toLowerCase();
      var rows = [];

      _.each(vm.groups, function (group) {
        group.match = !term || group.name.toLowerCase().indexOf(term) !== -1;
        if (group.match) {
          rows = rows.concat(group.rows);
        }
      });

      vm.matching = _.filter(vm.groups, 'match').length;
      vm.summary = _.assign({all: rows.length}, _.countBy(rows, 'eta'));
      _.each(vm.groups, function (group) {
        group.shown = !group.match ? [] : vm.filter === 'all' ? group.rows : _.filter(group.rows, {eta: vm.filter});
      });
    }

    // expected_on is a local date (YYYY-MM-DD): build it locally, never via UTC parsing.
    function setEta(row, today) {
      row.date = null;
      row.days = null;
      row.eta = 'none';
      if (!row.expected_on) {
        return;
      }

      var p = row.expected_on.split('-');
      row.date = new Date(+p[0], p[1] - 1, +p[2]);
      row.days = Math.round((row.date - today) / 86400000);
      row.eta = row.days < 0 ? 'overdue' : row.days <= SOON_DAYS ? 'soon' : 'later';
    }

    function etaLabel(row) {
      if (row.days === null) {
        return $translate.instant('datacenter.pending.NO_DATE');
      }
      if (row.days < 0) {
        return $translate.instant('datacenter.pending.OVERDUE_DAYS', {days: -row.days});
      }

      return row.days === 0
        ? $translate.instant('datacenter.pending.TODAY')
        : $translate.instant('datacenter.pending.IN_DAYS', {days: row.days});
    }

    function where(row) {
      if (row.kind === 'item' && row.size === 0) {
        return '0U · ' + $translate.instant('datacenter.rail.' + row.rail) + ' · ' + $translate.instant('datacenter.face.' + row.face);
      }

      return row.kind === 'rack'
        ? $translate.instant('datacenter.pending.WHOLE_RACK')
        : DcimGeometry.range(row.u, row.size) + ' · ' + $translate.instant('datacenter.face.' + row.face) +
          ' · ' + $translate.instant('datacenter.depth.' + row.depth);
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
        Api.all('rack/' + row.rack.id + '/item').getList({showall: 1}),
      ]).then(function (res) {
        var item = _.find(res[1], {id: row.id});

        return item && SlotModal.open(res[0], res[1], item, false);
      }).then(load);
    }

    function markInstalled(row) {
      Api.all('pending/' + row.kind + '/' + row.id + '/installed').post({}).then(function () {
        Alert.success($translate.instant('datacenter.pending.INSTALLED', {name: row.label}));

        return load();
      });
    }
  }
})();
