(function () {
  'use strict';

  angular
    .module('app.pxe.file.list')
    .component('pxeFileTable', {
      require: {
        list: '\^list',
      },
      bindings: {
        showName: '=?',
        showActions: '=?',
      },
      controller: 'PxeFileTableCtrl as table',
      transclude: true,
      templateUrl: 'app/pxe/file/list/list.table.html'
    })
    .controller('PxeFileTableCtrl', PxeFileTableCtrl)
    ;

  /**
   * @ngInject
   */
  function PxeFileTableCtrl() {
    var table = this;

    // Matches the application's health warning for file server certificates.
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
     * The certificate expires soon (or has expired), or the file server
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
