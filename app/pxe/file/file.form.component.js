(function () {
  'use strict';

  var INPUTS = {
    name: '',
    install_max_concurrent: '',
    http: {
      host: '',
      port: '',
      use_https: false,
      https_port: '',
      api_key: ''
    },
    ssh: {
      port: '',
      public_key: '',
    },
    reset_ssh_host_key: false,
  };

  var SYNC_ERRORS = {
    host_key_mismatch: 'pxe.file.sync_error.HOST_KEY_MISMATCH',
    host_key_not_recorded: 'pxe.file.sync_error.HOST_KEY_NOT_RECORDED',
  };

  angular
    .module('app.pxe')
    .component('pxeFileForm', {
      require: {},
      bindings: {
        form: '=',
      },
      controller: 'PxeFileFormCtrl as pxeFileForm',
      transclude: true,
      templateUrl: 'app/pxe/file/file.form.html'
    })
    .controller('PxeFileFormCtrl', PxeFileFormCtrl)
  ;

  /**
   * @ngInject
   */
  function PxeFileFormCtrl(Select, $scope, _, $rootScope, $translate) {
    var pxeFileForm = this;

    pxeFileForm.$onInit = init;
    pxeFileForm.input = _.clone(INPUTS);
    pxeFileForm.parentServers = Select('pxe/file');
    pxeFileForm.groups = Select('group');
    pxeFileForm.syncErrorText = syncErrorText;

    //////////

    function init() {
      pxeFileForm.form.getData = getData;

      if (pxeFileForm.form.on) {
        pxeFileForm.form
          .on('load', storeState)
          .on('change', storeState)
        ;
      }
    }

    function fillFormInputs() {
      _.overwrite(pxeFileForm.input, pxeFileForm.form.input);
    }

    function storeState(response) {
      $rootScope.$evalAsync(function () {
        fillFormInputs();
        // Resetting the SSH host key is a one-off action, not a setting: don't repeat it on the next save.
        pxeFileForm.input.reset_ssh_host_key = false;
        pxeFileForm.groups.selected = response.group;
        pxeFileForm.parentServers.selected = response.parent;
        pxeFileForm.parentServers = pxeFileForm.parentServers.filter({'id_not_in[]': response.id})
      });
    }

    function syncErrorText(error) {
      return $translate.instant(SYNC_ERRORS[error] || 'pxe.file.sync_error.FAILED');
    }

    function getData() {
        var data = _.clone(pxeFileForm.input);
        // `http.https` is status the API reports, not a setting. An empty
        // port means "use the default".
        data.http = _.omit(data.http, 'https');
        if (!data.http.https_port) {
          delete data.http.https_port;
        }
        // The recorded host key is reported by the API, not set here.
        data.ssh = _.omit(data.ssh, ['host_key', 'host_key_checked']);
        data.group_id = pxeFileForm.groups.getSelected('id') || null;
        data.parent_id = pxeFileForm.parentServers.getSelected('id') || null;

      return data;
    }
  }
})();
