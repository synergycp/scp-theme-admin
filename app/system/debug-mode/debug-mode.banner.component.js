(function () {
  'use strict';

  var TEMPLATE = 'app/system/debug-mode/debug-mode.banner.html';
  var HELP_URL = 'https://kb.synergycp.com/docs/troubleshooting/debugmode/';

  angular
    .module('app.system.debug-mode')
    .component('systemDebugModeBanner', {
      require: {},
      bindings: {},
      controller: 'SystemDebugModeBannerCtrl as banner',
      template:
        '<div class="alert alert-danger m0 no-rounding" ng-if="banner.state.isOn">' +
          '<i class="fa fa-exclamation-triangle"></i> ' +
          '<span translate="debug-mode.banner.TEXT"></span> ' +
          '<a class="btn btn-xs btn-default" ng-href="{{ banner.helpUrl }}" ' +
            'target="_blank" rel="noopener" ' +
            'translate="debug-mode.banner.HELP"></a>' +
        '</div>',
    })
    .controller('SystemDebugModeBannerCtrl', SystemDebugModeBannerCtrl)
    .factory('DebugModeService', makeDebugModeService)
    .run(registerDebugModeBanner);

  /**
   * [BMD-372] Show the banner above every page of the admin panel. The app
   * shell renders each template listed in $rootScope.banners.
   *
   * @ngInject
   */
  function registerDebugModeBanner($rootScope, $templateCache, Auth, DebugModeService) {
    $templateCache.put(TEMPLATE, '<system-debug-mode-banner></system-debug-mode-banner>');
    $rootScope.banners = ($rootScope.banners || []).concat([TEMPLATE]);

    // Ask once per sign-in, and only while signed in.
    Auth.whileLoggedIn(DebugModeService.check, DebugModeService.clear);
  }

  /**
   * @ngInject
   */
  function makeDebugModeService(Api) {
    var DebugModeService = {
      state: { isOn: false },
      check: check,
      clear: clear,
    };

    return DebugModeService;

    //////////

    function check() {
      // Never alert: on failure there is simply nothing to show.
      return Api.one('system/debug-mode')
        .withoutAlertingOnErrors()
        .get()
        .then(function (response) {
          DebugModeService.state.isOn = !!response.is_on_in_production;
        })
        .catch(angular.noop);
    }

    function clear() {
      DebugModeService.state.isOn = false;
    }
  }

  /**
   * Warns that the application was left in debug mode.
   *
   * @ngInject
   */
  function SystemDebugModeBannerCtrl(RouteHelpers, DebugModeService) {
    var banner = this;

    banner.state = DebugModeService.state;
    banner.helpUrl = HELP_URL;
    banner.$onInit = init;

    //////////

    function init() {
      RouteHelpers.loadLang('debug-mode');
    }
  }
})();
