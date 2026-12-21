(function () {
  'use strict';

  angular
    .module('app.layout.breadcrumbs')
    .config(nameRecordsInTrail);

  /**
   * [BA-60] Pages that load their record through Edit get the record's name
   * in the trail without any code of their own.
   *
   * @ngInject
   */
  function nameRecordsInTrail($provide) {
    $provide.decorator('Edit', decorateEdit);
  }

  /**
   * @ngInject
   */
  function decorateEdit($delegate, Breadcrumbs) {
    return function (url) {
      var edit = $delegate.apply(this, arguments);
      var showName = Breadcrumbs.record();

      // Only the record the page itself is about.
      if (showName.id != null && String(url).split('/').pop() === String(showName.id)) {
        edit.on(['load', 'change'], function () {
          showName(edit.input);
        });
      }

      return edit;
    };
  }
})();
