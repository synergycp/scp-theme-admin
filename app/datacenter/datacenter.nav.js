(function () {
  'use strict';

  angular.module('app.datacenter').config(NavConfig).run(NavRun);

  var DATACENTERS = {
    translate: 'nav.datacenter.DATACENTERS',
    sref: 'app.datacenter.dc.list',
  };

  var RACKS = {
    translate: 'nav.datacenter.RACKS',
    sref: 'app.datacenter.rack.list',
  };

  var PENDING = {
    translate: 'nav.datacenter.PENDING',
    sref: 'app.datacenter.pending',
  };

  var FIND_SPACE = {
    translate: 'nav.datacenter.FIND_SPACE',
    sref: 'app.datacenter.find-space',
  };

  /**
   * @ngInject
   */
  function NavConfig(NavProvider) {
    NavProvider.group('datacenter', {
      translate: 'nav.datacenter.TITLE',
      icon: 'fa fa-building',
    });
  }

  /**
   * @ngInject
   */
  function NavRun(Auth, Nav, Permission, _) {
    var group = Nav.group('datacenter');

    Auth.whileLoggedIn(checkPerms, hide);

    function checkPerms() {
      Permission.map().then(showPermitted);
    }

    function showPermitted(map) {
      if (_.get(map, 'datacenter.racks.read')) {
        group.item(DATACENTERS);
        group.item(RACKS);
        group.item(PENDING);
        group.item(FIND_SPACE);
      }
    }

    function hide() {
      group.remove(DATACENTERS);
      group.remove(RACKS);
      group.remove(PENDING);
      group.remove(FIND_SPACE);
    }
  }
})();
