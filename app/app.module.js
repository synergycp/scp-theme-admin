(function () {
  'use strict';

  angular
    .module('app', [
      'app.core',
      'app.dashboard',
      'app.user',
      'app.pxe',
      'app.network',
      'app.datacenter',
      'app.hardware',
      'app.permission',
      'app.system',
    ]);
})();
