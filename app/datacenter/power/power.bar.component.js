(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .component('dcimPowerBar', {
      bindings: {
        committed: '<',
        budget: '<',
      },
      controller: DcimPowerBarCtrl,
      template:
        '<span ng-if="$ctrl.budget === null || $ctrl.budget === undefined" class="text-muted"' +
        ' title="{{ \'datacenter.power.NO_BUDGET\' | translate }}">—</span>' +
        '<div ng-if="$ctrl.budget !== null && $ctrl.budget !== undefined">' +
        '<div class="progress progress-xs mb0">' +
        '<div class="progress-bar" ng-class="$ctrl.over() ? \'progress-bar-danger\' : \'progress-bar-success\'"' +
        ' ng-style="{width: $ctrl.pct() + \'%\'}"></div></div>' +
        '<small ng-class="{\'text-danger\': $ctrl.over()}">{{ $ctrl.committed | number }} / {{ $ctrl.budget | number }} W</small>' +
        '</div>',
    })
    ;

  /**
   * Committed power (installed + pending) against a rack's or datacenter's budget; red when over.
   */
  function DcimPowerBarCtrl() {
    var $ctrl = this;

    $ctrl.over = function () {
      return $ctrl.committed > $ctrl.budget;
    };

    $ctrl.pct = function () {
      return $ctrl.budget > 0 ? Math.min(100, 100 * $ctrl.committed / $ctrl.budget) : ($ctrl.committed > 0 ? 100 : 0);
    };
  }
})();
