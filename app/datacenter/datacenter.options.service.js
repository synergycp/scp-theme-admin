(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .factory('DcimOptions', DcimOptions)
    .filter('dcimType', dcimTypeFilter)
    ;

  /**
   * Limits and lists owned by the API (GET datacenter/options): item types, linkable types, max rack units.
   *
   * @ngInject
   */
  function DcimOptions(Api) {
    var promise = null;

    return {
      get: function () {
        promise = promise || Api.one('datacenter/options').get().catch(function (response) {
          promise = null;
          throw response;
        });

        return promise;
      },
    };
  }

  /**
   * {{ item.type | dcimType }} → translated type name.
   *
   * @ngInject
   */
  function dcimTypeFilter($translate) {
    return function (type) {
      return type ? $translate.instant('datacenter.type.' + type) : '';
    };
  }
})();
