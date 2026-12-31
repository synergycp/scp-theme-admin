(function () {
  'use strict';

  var TEMPLATE = 'app/system/update-status/update-status.banner.html';

  angular
    .module('app.system.update-status')
    .component('systemUpdateStatusBanner', {
      require: {},
      bindings: {},
      controller: 'SystemUpdateStatusBannerCtrl as banner',
      template:
        '<div class="alert alert-danger m0 no-rounding" ng-if="banner.state.isIncomplete">' +
          '<i class="fa fa-exclamation-triangle"></i> ' +
          '<span translate="update-status.banner.TEXT"></span>' +
        '</div>',
    })
    .controller('SystemUpdateStatusBannerCtrl', SystemUpdateStatusBannerCtrl)
    .factory('UpdateStatusService', makeUpdateStatusService)
    .run(registerUpdateStatusBanner);

  /**
   * [BMD-480] Show the banner above every page of the admin panel. The app
   * shell renders each template listed in $rootScope.banners.
   *
   * @ngInject
   */
  function registerUpdateStatusBanner($rootScope, $templateCache, Auth, UpdateStatusService) {
    $templateCache.put(TEMPLATE, '<system-update-status-banner></system-update-status-banner>');
    $rootScope.banners = ($rootScope.banners || []).concat([TEMPLATE]);

    // Ask once per sign-in, and only while signed in.
    Auth.whileLoggedIn(UpdateStatusService.check, UpdateStatusService.clear);
  }

  /**
   * @ngInject
   */
  function makeUpdateStatusService(Api) {
    var UpdateStatusService = {
      state: { isIncomplete: false },
      check: check,
      clear: clear,
    };

    return UpdateStatusService;

    //////////

    function check() {
      // Never alert: on failure there is simply nothing to show.
      return Api.one('system/update-status')
        .withoutAlertingOnErrors()
        .get()
        .then(function (response) {
          UpdateStatusService.state.isIncomplete = !!response.is_incomplete;
        })
        .catch(angular.noop);
    }

    function clear() {
      UpdateStatusService.state.isIncomplete = false;
    }
  }

  /**
   * Warns that the last version update did not complete.
   *
   * @ngInject
   */
  function SystemUpdateStatusBannerCtrl(RouteHelpers, UpdateStatusService) {
    var banner = this;

    banner.state = UpdateStatusService.state;
    banner.$onInit = init;

    //////////

    function init() {
      RouteHelpers.loadLang('update-status');
    }
  }
})();
