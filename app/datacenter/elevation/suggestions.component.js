(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .component('dcimRackSuggestions', {
      bindings: {
        rack: '<',
        refresh: '<',
        canEdit: '<',
        onPlace: '&',
      },
      controller: 'DcimRackSuggestionsCtrl as sug',
      templateUrl: 'app/datacenter/elevation/suggestions.html',
    })
    .controller('DcimRackSuggestionsCtrl', DcimRackSuggestionsCtrl)
    ;

  /**
   * Servers cabled to a switch in this rack, grouped by switch. Placing one is always the admin's call.
   *
   * @ngInject
   */
  function DcimRackSuggestionsCtrl(Api) {
    var sug = this;

    sug.groups = [];
    sug.$onChanges = load;

    function load() {
      if (!sug.rack) {
        return;
      }
      Api.all('rack/' + sug.rack.id + '/suggestions').getList().then(function (rows) {
        sug.groups = _.map(_.groupBy(rows, 'switch.id'), function (servers) {
          return {'switch': servers[0]['switch'], servers: servers};
        });
      });
    }
  }
})();
