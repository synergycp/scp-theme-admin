(function () {
  'use strict';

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
  function DatacenterIndexCtrl(DatacenterList, $scope) {
    var vm = this;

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

    vm.list.load();
    $scope.$on('$destroy', vm.list.clearPaginationAndSortFromUrl);

    function create() {
      vm.list.create(vm.create.getData());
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
