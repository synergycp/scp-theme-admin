(function () {
  'use strict';

  var INPUTS = {
    name: '',
    city: '',
    address: '',
  };

  angular
    .module('app.datacenter')
    .component('datacenterForm', {
      bindings: {
        form: '=',
      },
      controller: 'DatacenterFormCtrl as dcForm',
      templateUrl: 'app/datacenter/dc/dc.form.html',
    })
    .controller('DatacenterFormCtrl', DatacenterFormCtrl)
    ;

  /**
   * @ngInject
   */
  function DatacenterFormCtrl(_, $rootScope) {
    var dcForm = this;

    dcForm.input = _.clone(INPUTS);
    dcForm.$onInit = init;

    function init() {
      dcForm.form.getData = getData;

      if (dcForm.form.on) {
        dcForm.form.on(['change', 'load'], function () {
          $rootScope.$evalAsync(function () {
            _.overwrite(dcForm.input, dcForm.form.input);
          });
        });
      }
    }

    function getData() {
      var data = _.clone(dcForm.input);
      data.address = data.address || null;

      return data;
    }
  }
})();
