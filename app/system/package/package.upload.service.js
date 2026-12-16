(function () {
  "use strict";

  var HELP_URL =
    "https://kb.synergycp.com/docs/additionalconfiguration/custompackageuploads/";

  angular
    .module("app.system.package")
    .factory("PackageUpload", makePackageUpload);

  /**
   * [BMD-416] Whether this administrator can upload a custom package archive:
   * uploads must be turned on for the installation, and the administrator
   * needs the upload permission.
   *
   * @ngInject
   */
  function makePackageUpload(Api, Permission) {
    return {
      helpUrl: HELP_URL,
      check: check,
    };

    //////////

    /**
     * @return {Promise<{can: boolean, isTurnedOff: boolean}>} isTurnedOff is
     *   only reported to administrators who could upload otherwise.
     */
    function check() {
      return Permission.has("system.package.upload").then(function (allowed) {
        if (!allowed) {
          return { can: false, isTurnedOff: false };
        }

        return Api.one("package/upload")
          .withoutAlertingOnErrors()
          .get()
          .then(function (response) {
            var isEnabled = !!response.is_enabled;

            return { can: isEnabled, isTurnedOff: !isEnabled };
          })
          .catch(function () {
            // Never offer the form when the answer is unknown.
            return { can: false, isTurnedOff: false };
          });
      });
    }
  }
})();
