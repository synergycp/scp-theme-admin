(function () {
  'use strict';

  // Template download: the column header (contract of POST datacenter/import) plus two example rows.
  var TEMPLATE = [
    'datacenter,rack,rack_units,row,u,size,depth,face,type,name,device,power_watts,pending,expected_on,reference',
    'ASH1,A-01,42,A,10,2,full,front,server,web-01,web-01,350,no,,',
    'ASH1,A-01,42,A,42,1,half,front,patch,PP-A01,,,yes,2027-01-15,PO-123',
  ].join('\r\n') + '\r\n';

  angular
    .module('app.datacenter')
    .controller('DcimImportCtrl', DcimImportCtrl)
    ;

  /**
   * CSV import: Preview (dry run) → rows / counts → Apply only when there are no errors.
   *
   * @ngInject
   */
  function DcimImportCtrl(ApiUpload) {
    var vm = this;

    vm.templateHref = 'data:text/csv;charset=utf-8,' + encodeURIComponent(TEMPLATE);
    vm.file = null;
    vm.result = null;
    vm.applied = false;
    vm.busy = false;
    vm.preview = function () { send(true); };
    vm.apply = function () { send(false); };
    vm.canApply = canApply;
    vm.onFile = function () {
      vm.result = null;
      vm.applied = false;
    };

    function canApply() {
      return !vm.busy && !vm.applied && vm.result && vm.result.counts && vm.result.counts.errors === 0;
    }

    function send(dryRun) {
      if (!vm.file) {
        return;
      }
      vm.busy = true;
      ApiUpload.post('datacenter/import', vm.file, {file: vm.file, dry_run: dryRun ? 1 : 0});

      // ApiUpload resolves 422 without its body; the raw upload promise keeps it (rows with errors).
      vm.file.upload.then(function (response) {
        vm.result = response.data.data;
        vm.applied = !dryRun;
      }, function (response) {
        var body = response.data || {};
        vm.result = body.data && body.data.rows ? body.data : null;
      }).finally(function () {
        vm.busy = false;
      });
    }
  }
})();
