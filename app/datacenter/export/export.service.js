(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .service('DcimDownload', DcimDownloadService)
    ;

  /**
   * File downloads for DCIM: the CSV export (GET datacenter/export) and saving any in-memory file.
   *
   * The export is fetched as a blob with the API key as a request param, like every other API call, so the key
   * never lands in a link or the browser history.
   *
   * @ngInject
   */
  function DcimDownloadService(Api, ApiKey, Alert, $http, $translate) {
    var svc = this;

    svc.save = save;
    svc.exportCsv = exportCsv;

    /**
     * @param {object} params datacenter, rack and/or q; a rack export is named after the rack
     * @param {string} [name] file name suffix, e.g. the rack name
     */
    function exportCsv(params, name) {
      var query = _.assign({key: ApiKey.get()}, _.omitBy(params, function (value) {
        return value === null || value === undefined || value === '';
      }));

      return $http.get(Api.baseUrl() + '/datacenter/export', {params: query, responseType: 'blob'})
        .then(function (response) {
          save(response.data, 'dcim-export-' + (name ? slug(name) + '-' : '') + today() + '.csv');
        }, function () {
          Alert.danger($translate.instant('datacenter.export.FAILED'));
        });
    }

    // Blob + object URL built on click: Chrome silently drops some data: URL downloads.
    function save(content, filename, type) {
      var blob = content instanceof Blob ? content : new Blob([content], {type: type || 'text/csv;charset=utf-8'});
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');

      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }

    function slug(text) {
      return String(text).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    }

    // Local date, not toISOString (UTC would give tomorrow's date in the evening west of UTC).
    function today() {
      var d = new Date();

      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    }
  }
})();
