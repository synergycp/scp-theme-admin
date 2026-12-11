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
  function DcimLocationPanelCtrl(DcimGeometry) {
    var loc = this;

    loc.range = function () {
      var item = loc.location.item;

      return DcimGeometry.range(item.u, item.size);
    };
  }
})();
