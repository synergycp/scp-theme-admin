(function () {
  'use strict';

  angular
    .module('app.network.console.server.list')
    .component('consoleServerTable', {
      require: {
        list: '\^list',
      },
      bindings: {
        showName: '=?',
        showHealth: '=?',
        showHostname: '=?',
        showActions: '=?',
      },
      controller: 'ConsoleServerTableCtrl as table',
      transclude: true,
      templateUrl: 'app/network/console/server/list/list.table.html'
    })
    .controller('ConsoleServerTableCtrl', ConsoleServerTableCtrl)
    ;

  /**
   * @ngInject
   */
  function ConsoleServerTableCtrl() {
    var table = this;

    // The same number of days the file server list uses.
    var CERTIFICATE_WARN_DAYS = 14;

    table.$onInit = init;
    table.certificateNeedsAttention = certificateNeedsAttention;

    function init() {
      _.defaults(table, {
        showName: true,
        showHealth: true,
        showHostname: true,
        showActions: true,
      });
    }

    /**
     * The certificate expires soon (or has expired), or the console server
     * reported that it could not renew it.
     */
    function certificateNeedsAttention(row) {
      var certificate = row.certificate || {};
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
