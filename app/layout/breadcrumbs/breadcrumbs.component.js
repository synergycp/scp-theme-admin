(function () {
  'use strict';

  var TEMPLATE = 'app/layout/breadcrumbs/breadcrumbs.banner.html';

  angular
    .module('app.layout.breadcrumbs')
    .component('layoutBreadcrumbs', {
      require: {},
      bindings: {},
      controller: 'LayoutBreadcrumbsCtrl as breadcrumbs',
      template:
        '<ol class="breadcrumb m0" aria-label="Breadcrumb" ng-if="breadcrumbs.items.length">' +
          '<li ng-repeat="crumb in breadcrumbs.items track by $index" ng-class="{ active: $last }">' +
            '<a ng-if="crumb.href && !$last" ng-href="{{ crumb.href }}" ' +
              'ng-bind="crumb.translate ? (crumb.translate | translate) : crumb.text"></a>' +
            '<span ng-if="!crumb.href || $last" ' +
              'ng-bind="crumb.translate ? (crumb.translate | translate) : crumb.text"></span>' +
          '</li>' +
        '</ol>',
    })
    .controller('LayoutBreadcrumbsCtrl', LayoutBreadcrumbsCtrl)
    .run(registerBreadcrumbs);

  /**
   * [BA-60] Show the trail above every page of the admin panel. The app
   * shell renders each template listed in $rootScope.banners.
   *
   * @ngInject
   */
  function registerBreadcrumbs($rootScope, $templateCache) {
    $templateCache.put(TEMPLATE, '<layout-breadcrumbs></layout-breadcrumbs>');
    $rootScope.banners = ($rootScope.banners || []).concat([TEMPLATE]);
  }

  /**
   * @ngInject
   */
  function LayoutBreadcrumbsCtrl(Breadcrumbs) {
    var breadcrumbs = this;

    breadcrumbs.items = Breadcrumbs.items;
  }
})();
