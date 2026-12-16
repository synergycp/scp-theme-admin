(function () {
  'use strict';

  angular
    .module('app.system.log.list.filters')
    .controller('LogFiltersCtrl', LogFiltersCtrl)
    ;

  /**
   * @ngInject
   */
  function LogFiltersCtrl(Select, Observable, $state, $q, $timeout) {
    var filters = this;

    filters.$onInit = init;
    filters.$onChanges = $onChanges;

    filters.searchFocus = Observable(false);
    // Types come from the API (App\Log\LogUserType); each type's value is
    // also the endpoint its users are listed from.
    filters.userTypes = Select('log/user-type');
    filters.userType = null;
    filters.users = {};

    filters.fireChangeEvent = fireChangeEvent;
    filters.changeUserType = changeUserType;

    //////////

    function init() {
      filters.current = filters.current || {};

      var promises = [
        $timeout(),
        filters.userTypes.refresh().then(buildUserSelects),
      ];

      $q.all(promises)
        .then(listenForChanges)
        .then(fireChangeEvent)
        ;
    }

    function buildUserSelects() {
      _.each(filters.userTypes.items, function (type) {
        filters.users[type.value] = Select(type.value).multi();
      });

      filters.userType = filters.users[$state.params.user_type]
        ? $state.params.user_type
        : _.get(filters.userTypes.items, '[0].value');

      return filters.userType &&
        filters.users[filters.userType].setSelectedId($state.params.user);
    }

    function listenForChanges() {
      _.each(filters.users, function (select) {
        select.on('change', fireChangeEvent);
      });
    }

    // Only one user type is filtered at a time: drop the others' selection.
    function changeUserType() {
      _.each(filters.users, function (select, type) {
        if (type !== filters.userType && _.size(select.selected)) {
          select.clear();
        }
      });
    }

    function fireChangeEvent() {
      var users = filters.users[filters.userType];
      var ids = _.map((users && users.selected) || [], 'id').join(',');

      _.assign(filters.current, {
        user_type: ids ? filters.userType : undefined,
        user: ids || undefined,
      });

      if (filters.change) {
        filters.change();
      }
    }

    function $onChanges(changes) {
      if (changes.show) {
        var onShow = filters.searchFocus.set.bind(null, true);
        (changes.show.currentValue ? onShow : angular.noop)();
      }
    }
  }
})();
