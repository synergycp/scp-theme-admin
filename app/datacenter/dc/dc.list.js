(function () {
  'use strict';

  var PER_PAGE = 5;

  angular
    .module('app.datacenter')
    .factory('DatacenterList', DatacenterListFactory)
    .controller('DatacenterIndexCtrl', DatacenterIndexCtrl)
    .controller('DatacenterViewCtrl', DatacenterViewCtrl)
    .component('datacenterTable', {
      require: {
        list: '\^list',
      },
      controller: angular.noop,
      controllerAs: 'table',
      templateUrl: 'app/datacenter/dc/dc.table.html',
    })
    ;

  /**
   * @ngInject
   */
  function DatacenterListFactory(ListConfirm, List) {
    return function () {
      var list = List('datacenter');
      list.confirm = ListConfirm(list, 'datacenter.dc.modal.delete');
      list.bulk.add('Delete', list.confirm.delete);

      return list;
    };
  }

  /**
   * @ngInject
   */
  function DatacenterIndexCtrl(DatacenterList, Api, Permission, DcimImportModal, DcimDownload, $scope, $state, $stateParams) {
    var vm = this;

    // CSV import lives in a modal next to "+"; needs write permission like the API.
    vm.canImport = false;
    vm.openImport = function () {
      DcimImportModal.open().then(vm.list.refresh.now);
    };
    // CSV of every rack (one row per U), narrowed by the list's search like the table.
    vm.exportCsv = function () {
      return DcimDownload.exportCsv({q: $state.params.q});
    };
    Permission.map().then(function (map) {
      vm.canImport = !!_.get(map, 'datacenter.racks.write');
    });

    // Table or cards tab, kept in the URL (?view=cards).
    vm.view = $stateParams.view === 'cards' ? 'cards' : 'table';
    vm.setView = setView;
    vm.racksByDc = {};
    vm.pendingByDc = {};
    vm.usedPct = usedPct;

    vm.list = DatacenterList().setPaginationAndSortToUrl();
    vm.create = {
      input: {},
      submit: create,
    };
    vm.logs = {
      filter: {
        target_type: 'datacenter',
      },
    };

    if (!$stateParams.per_page) {
      vm.list.pages.per = PER_PAGE;
    }
    vm.list.load();
    $scope.$on('$destroy', vm.list.clearPaginationAndSortFromUrl);
    $scope.$watchCollection('vm.list.items', loadCards);

    function create() {
      vm.list.create(vm.create.getData());
    }

    function setView(view) {
      vm.view = view;
      $state.go($state.current.name, {view: view === 'cards' ? 'cards' : undefined}, {location: 'replace'});
      loadCards();
    }

    function usedPct(dc) {
      return dc.units_total ? Math.round(100 * dc.units_used / dc.units_total) : 0;
    }

    // Cards need every rack (picture) and pending count per datacenter: two calls, only on the cards tab.
    function loadCards() {
      if (vm.view !== 'cards' || !(vm.list.items || []).length) {
        return;
      }

      Api.all('rack').getList({showall: 1}).then(function (racks) {
        vm.racksByDc = _.groupBy(racks, function (rack) { return rack.datacenter.id; });
      });
      Api.all('pending').getList().then(function (rows) {
        vm.pendingByDc = _.countBy(rows, function (row) { return row.datacenter.id; });
      });
    }
  }

  /**
   * @ngInject
   */
  function DatacenterViewCtrl(Edit, $stateParams) {
    var vm = this;

    vm.edit = Edit('datacenter/' + $stateParams.id);
    vm.edit.submit = function () {
      vm.edit.patch(vm.edit.getData());
    };
    vm.logs = {
      filter: {
        target_type: 'datacenter',
        target_id: $stateParams.id,
      },
    };

    vm.edit.getCurrent();
  }
})();
