(function () {
  'use strict';

  angular
    .module('app.pxe.dhcp.list')
    .component('pxeDhcpTable', {
      require: {
        list: '\^list',
      },
      bindings: {
        showName: '=?',
        showActions: '=?',
      },
      controller: 'ServerTableCtrl as table',
      transclude: true,
      templateUrl: 'app/pxe/dhcp/list/list.table.html'
    })
    .controller('ServerTableCtrl', ServerTableCtrl)
    ;

  /**
   * @ngInject
   */
  function ServerTableCtrl() {
    var table = this;

    // The same number of days the file server list uses.
    var CERTIFICATE_WARN_DAYS = 14;

    table.$onInit = init;
    table.certificateNeedsAttention = certificateNeedsAttention;

    ///////////

    function init() {
      _.defaults(table, {
        showName: true,
        showActions: true,
      });
    }

    /**
     * The certificate expires soon (or has expired), or the DHCP server
     * reported that it could not renew it.
     */
    function certificateNeedsAttention(row) {
      var certificate = ((row.http || {}).https || {}).certificate || {};
      if (certificate.error) {
        return true;
      }
      if (!certificate.expires_at) {
        return false;
      }

      var secondsLeft = certificate.expires_at.unix - Date.now() / 1000;

      return secondsLeft <= CERTIFICATE_WARN_DAYS * 86400;
    }
  }
})();
