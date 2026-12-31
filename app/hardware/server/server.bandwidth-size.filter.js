(function () {
  "use strict";

  angular
    .module("app.hardware.server")
    .filter("isBandwidthSize", isBandwidthSizeFilter);

  // A number, optionally followed by a unit: 500GB, 10 TB, 1.5T, 2000.
  var SIZE = /^\s*(\d+(\.\d+)?|\.\d+)\s*[KMGTPE]?(B|BPS)?\s*$/i;

  /**
   * Whether the text entered in a Max Bandwidth field reads as an amount
   * of data. Nothing entered counts as fine: the field is optional.
   */
  function isBandwidthSizeFilter() {
    return function (value) {
      if (value === undefined || value === null || value === "") {
        return true;
      }

      return SIZE.test(String(value));
    };
  }
})();
