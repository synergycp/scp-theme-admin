(function () {
  angular
    .module('app.datacenter')
    .config(routeConfig)
    ;

  /**
   * @ngInject
   */
  function routeConfig($stateProvider, RouteHelpersProvider) {
    var helper = RouteHelpersProvider;
    $stateProvider
      .state('app.datacenter', {
        url: '/datacenter',
        abstract: true,
        template: helper.dummyTemplate,
        resolve: helper.resolveFor('lang:datacenter'),
      })
      .state('app.datacenter.dc', {
        url: '/dc',
        abstract: true,
        template: helper.dummyTemplate,
      })
      .state('app.datacenter.dc.list', {
        url: '?q&view',
        title: 'Datacenters',
        controller: 'DatacenterIndexCtrl as vm',
        reloadOnSearch: false,
        templateUrl: helper.basepath('datacenter/dc/dc.index.html'),
      })
      .state('app.datacenter.dc.view', {
        url: '/:id',
        title: 'Edit Datacenter',
        controller: 'DatacenterViewCtrl as vm',
        templateUrl: helper.basepath('datacenter/dc/dc.view.html'),
      })
      .state('app.datacenter.rack', {
        url: '/rack',
        abstract: true,
        template: helper.dummyTemplate,
      })
      .state('app.datacenter.rack.list', {
        url: '?datacenter',
        title: 'Racks',
        controller: 'RackIndexCtrl as vm',
        reloadOnSearch: false,
        templateUrl: helper.basepath('datacenter/rack/rack.index.html'),
      })
      .state('app.datacenter.rack.view', {
        url: '/:id?hl&slot&place',
        title: 'Rack',
        controller: 'RackViewCtrl as vm',
        reloadOnSearch: false,
        templateUrl: helper.basepath('datacenter/elevation/elevation.html'),
      })
      .state('app.datacenter.pending', {
        url: '/pending?datacenter',
        title: 'Pending',
        controller: 'DcimPendingCtrl as vm',
        reloadOnSearch: false,
        templateUrl: helper.basepath('datacenter/pending/pending.html'),
      })
      .state('app.datacenter.find-space', {
        url: '/find-space?size&depth&face&watts&datacenter&city',
        title: 'Find space',
        controller: 'DcimFindSpaceCtrl as vm',
        reloadOnSearch: false,
        templateUrl: helper.basepath('datacenter/search/search.html'),
      })
      .state('app.datacenter.rack.edit', {
        url: '/:id/edit',
        title: 'Edit Rack',
        controller: 'RackEditCtrl as vm',
        templateUrl: helper.basepath('datacenter/rack/rack.edit.html'),
      })
      ;

    // Log targets link to API URLs (e.g. ".../datacenter/2"); map them to the admin page.
    helper.url.map('/datacenter/([0-9]+)', function ($state, id) {
      return 'datacenter/dc/' + id;
    });
  }
})();
