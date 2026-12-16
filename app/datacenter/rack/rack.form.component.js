(function () {
  'use strict';

  var INPUTS = {
    datacenter_id: null,
    name: '',
    row: '',
    units: 42,
    power_budget_watts: null,
    pending: false,
    expected_on: null,
    reference: '',
  };

  angular
    .module('app.datacenter')
    .component('rackForm', {
      bindings: {
        form: '=',
        datacenters: '<',
      },
      controller: 'RackFormCtrl as rackForm',
      templateUrl: 'app/datacenter/rack/rack.form.html',
    })
    .controller('RackFormCtrl', RackFormCtrl)
    ;

  /**
   * @ngInject
   */
  function RackFormCtrl(_, Api, DcimOptions, $rootScope) {
    var rackForm = this;

    rackForm.input = _.clone(INPUTS);
    rackForm.$onInit = init;

    function init() {
      DcimOptions.get().then(function (options) {
        rackForm.maxUnits = options.max_units;
      });
      rackForm.form.getData = getData;
      _.assign(rackForm.input, _.pick(rackForm.form.input, 'datacenter_id'));

      // The edit page has no list of datacenters to pass in.
      if (!rackForm.datacenters) {
        Api.all('datacenter').getList({showall: 1}).then(function (items) {
          rackForm.datacenters = items;
        });
      }

      if (rackForm.form.on) {
        rackForm.form.on(['change', 'load'], function () {
          $rootScope.$evalAsync(fill);
        });
      }
    }

    function fill() {
      var input = rackForm.form.input;
      _.overwrite(rackForm.input, input);
      rackForm.input.datacenter_id = (input.datacenter || {}).id;
      rackForm.input.expected_on = input.expected_on ? new Date(input.expected_on + 'T00:00:00') : null;
    }

    function getData() {
      var data = _.clone(rackForm.input);
      var d = data.expected_on;

      data.expected_on = data.pending && d
        ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
        : null;
      data.reference = data.pending ? data.reference || null : null;
      data.row = data.row || null;

      return data;
    }

    function pad(n) {
      return n < 10 ? '0' + n : '' + n;
    }
  }
})();
