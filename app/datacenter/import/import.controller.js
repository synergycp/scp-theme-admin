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
    .service('DcimImportModal', DcimImportModalService)
    .controller('DcimImportCtrl', DcimImportCtrl)
    ;

  /**
   * Opened from the Datacenters list header. Resolves whenever the modal goes away (closed or dismissed):
   * the caller refreshes either way, since Apply may already have written.
   *
   * @ngInject
   */
  function DcimImportModalService($uibModal) {
    this.open = function () {
      return $uibModal.open({
        templateUrl: 'app/datacenter/import/import.html',
        controller: 'DcimImportCtrl',
        controllerAs: 'vm',
        size: 'lg',
      }).result.catch(angular.noop);
    };
  }

  /**
   * CSV import: Preview (dry run) → rows / counts → Apply only when there are no errors.
   *
   * @ngInject
   */
  function DcimImportCtrl(ApiUpload) {
    var vm = this;

    vm.downloadTemplate = downloadTemplate;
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

    // Blob + object URL built on click: Chrome silently drops some data: URL downloads.
    function downloadTemplate() {
      var url = URL.createObjectURL(new Blob([TEMPLATE], {type: 'text/csv;charset=utf-8'}));
      var link = document.createElement('a');

      link.href = url;
      link.download = 'dcim-import-template.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }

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
