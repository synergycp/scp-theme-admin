(function () {
  'use strict';

  angular
    .module('app.system.log')
    .component('logTarget', {
      require: {
      },
      bindings: {
        log: '=',
      },
      controller: 'LogTargetCtrl as logTarget',
      transclude: true,
      templateUrl: 'app/system/log/log.target.html'
    })
    .controller('LogTargetCtrl', LogTargetCtrl)
    ;

  /**
   * @ngInject
   */
  function LogTargetCtrl(Url, $scope) {
    var logTarget = this;

    logTarget.$onInit = init;
    logTarget.getHref = getHref;

    //////////

    // Runs on every digest: cache misses too, so an unmapped URL warns once instead of on each tick.
    function getHref(target) {
      if (!('href' in target)) {
        try {
          target.href = target.url ? Url.get(target.url) || null : null;
        } catch (_) {
          target.href = null;
        }
      }

      return target.href;
    }

    function init() {
    }
  }
})();
