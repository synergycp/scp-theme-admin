(function () {
    'use strict';

    var INPUTS = {
        name: '',
        hostname: '',
        port: 3000,
        use_https: false,
        https_port: 3443,
        api_key: '',
    };

    angular
        .module('app.network.console.server')
        .component('consoleServerForm', {
            require: {},
            bindings: {
                isCreating: '@',
                form: '=',
            },
            controller: 'ConsoleServerFormCtrl as consoleServerForm',
            transclude: true,
            templateUrl: 'app/network/console/server/server.form.html'
        })
        .controller('ConsoleServerFormCtrl', ConsoleServerFormCtrl)
    ;

    /**
     * @ngInject
     */
    function ConsoleServerFormCtrl(Select, _, $rootScope) {
        var consoleServerForm = this;

        consoleServerForm.$onInit = init;
        consoleServerForm.server = {};
        consoleServerForm.input = _.clone(INPUTS);
        consoleServerForm.groups = Select('group').multi();

        function init() {
            consoleServerForm.form.getData = getData;

            if (consoleServerForm.form.on) {
                consoleServerForm.form.on(['change', 'load'], storeState);
            }
        }

        function fillFormInputs() {
            _.assign(consoleServerForm.server, consoleServerForm.form.input);
            _.overwrite(consoleServerForm.input, consoleServerForm.form.input);
        }

        function storeState(response) {
            $rootScope.$evalAsync(function() {
                fillFormInputs();
            });
            _.setContents(consoleServerForm.groups.selected, response.groups);
        }

        function getData() {
            // `https` is status the API reports, not a setting. An empty
            // port means "use the default".
            var data = _.omit(consoleServerForm.input, 'https');
            if (!data.https_port) {
                delete data.https_port;
            }
            data.groups = _.map(consoleServerForm.groups.selected, 'id');
            return data;
        }
    }
})();
