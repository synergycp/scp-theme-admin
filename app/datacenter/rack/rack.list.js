(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .factory('RackList', RackListFactory)
    .controller('RackIndexCtrl', RackIndexCtrl)
    .controller('RackEditCtrl', RackEditCtrl)
    .component('rackTable', {
      require: {
        list: '\^list',
      },
      controller: angular.noop,
      controllerAs: 'table',
      templateUrl: 'app/datacenter/rack/rack.table.html',
    })
    ;

  /**
   * @ngInject
   */
  function RackListFactory(ListConfirm, List) {
    return function () {
      var list = List('rack');
      list.confirm = ListConfirm(list, 'datacenter.rack.modal.delete');
      list.bulk.add('Delete', list.confirm.delete);

      return list;
    };
  }

  /**
   * @ngInject
   */
  function RackIndexCtrl(RackList, Api, $scope, $state) {
    var vm = this;

    vm.list = RackList().setPaginationAndSortToUrl();
    vm.datacenters = [];
    vm.filter = {
      datacenter: $state.params.datacenter ? +$state.params.datacenter : null,
    };
    vm.onFilterChange = onFilterChange;
    vm.create = {
      input: {
        datacenter_id: vm.filter.datacenter,
      },
      submit: create,
    };
    vm.logs = {
      filter: {
        target_type: 'rack',
      },
    };

    // ponytail: plain <select> of every datacenter; switch to Select() search if lists grow past a few hundred.
    Api.all('datacenter').getList({per_page: 500}).then(function (items) {
      vm.datacenters = items;
    });
    onFilterChange();
    $scope.$on('$destroy', vm.list.clearPaginationAndSortFromUrl);

    function onFilterChange() {
      $state.go($state.current.name, {datacenter: vm.filter.datacenter}, {location: 'replace'});
      vm.list.filter({datacenter: vm.filter.datacenter || undefined}).load();
    }

    function create() {
      vm.list.create(vm.create.getData());
    }
  }

  /**
   * @ngInject
   */
  function RackEditCtrl(Edit, $stateParams) {
    var vm = this;

    vm.edit = Edit('rack/' + $stateParams.id);
    vm.edit.submit = function () {
      vm.edit.patch(vm.edit.getData());
    };
    vm.logs = {
      filter: {
        target_type: 'rack',
        target_id: $stateParams.id,
      },
    };

    vm.edit.getCurrent();
  }
})();
