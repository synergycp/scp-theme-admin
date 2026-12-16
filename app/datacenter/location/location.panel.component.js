(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .component('dcimLocationPanel', {
      bindings: {
        location: '<',
      },
      controller: 'DcimLocationPanelCtrl as loc',
      templateUrl: 'app/datacenter/location/location.component.html',
    })
    .controller('DcimLocationPanelCtrl', DcimLocationPanelCtrl)
    ;

  /**
   * Where a server/switch is racked. `location` key absent (no datacenter permission) → render nothing; null → not placed.
   *
   * @ngInject
   */
  function DcimLocationPanelCtrl(DcimGeometry, $translateModuleLoader, $translate) {
    var loc = this;

    // Manage Server / Manage Switch states don't resolve lang:datacenter.
    $translateModuleLoader.addPart('datacenter');
    $translate.refresh();

    loc.range = function () {
      var item = loc.location.item;

      return DcimGeometry.range(item.u, item.size);
    };
  }
})();
