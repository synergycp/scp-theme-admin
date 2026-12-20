(function () {
  'use strict';

  angular
    .module('app.system.package.list')
    .controller('PackageIndexCtrl', PackageIndexCtrl);

  /**
   * @ngInject
   */
  function PackageIndexCtrl(PackageList, ListFilter, $scope, EventEmitter, Api) {
    var vm = this;

    vm.list = PackageList()
      .setPaginationAndSortToUrl();
    vm.filters = ListFilter(vm.list);
    vm.refresh = refresh;

    vm.create = {
      input: {},
      submit: create,
    };
    EventEmitter().bindTo(vm.create);

    vm.create.on('created.relations', vm.list.refresh.now);

    vm.logs = {
      filter: {
        target_type: 'package',
      },
    };

    activate();

    ////////////

    function activate() {
      $scope.$on('$destroy', onDestroy);
    }

    function create() {
      vm.list.create(vm.create.getData())
        .then(vm.create.fire.bind(null, 'created'));
    }

    /**
     * [BMD-247] Check for new package versions, then reload the list.
     * The list is reloaded even when the check fails (the error is shown).
     */
    function refresh() {
      return vm.list.loader.during(
        Api.one('package/sync')
          .post()
          .catch(angular.noop)
      ).then(vm.list.refresh.now);
    }

    function onDestroy() {
      vm.list.clearPaginationAndSortFromUrl();
    }
  }
})();
