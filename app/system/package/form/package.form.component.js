(function () {
  "use strict";

  var INPUTS = {
    slug: "",
  };

  angular
    .module("app.system")
    .component("packageForm", {
      require: {},
      bindings: {
        form: "=",
      },
      controller: "PackageFormCtrl as packageForm",
      transclude: true,
      templateUrl: "app/system/package/form/package.form.html",
    })
    .controller("PackageFormCtrl", PackageFormCtrl);

  /**
   * @ngInject
   */
  function PackageFormCtrl(PackageUpload) {
    var packageForm = this;

    packageForm.$onInit = init;
    packageForm.input = _.clone(INPUTS);
    packageForm.package = null;
    packageForm.canUpload = false;
    packageForm.uploadTurnedOff = false;
    packageForm.uploadHelpUrl = PackageUpload.helpUrl;

    //////////

    function init() {
      packageForm.form.getData = getData;
      fillFormInputs();

      PackageUpload.check().then(function (upload) {
        packageForm.canUpload = upload.can;
        packageForm.uploadTurnedOff = upload.isTurnedOff;
      });

      var listen = packageForm.form.on || function () {};

      listen(["change", "load"], fillFormInputs);
    }

    function getData() {
      var data = _.clone(packageForm.input);
      data.package = packageForm.package;

      return data;
    }

    function fillFormInputs() {
      _.overwrite(packageForm.input, packageForm.form.input);
    }
  }
})();
