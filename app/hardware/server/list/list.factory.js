(function () {
  "use strict";

  angular.module("app.hardware").factory("ServerList", ServerListFactory);

  /**
   * ServerList Factory
   *
   * @ngInject
   */
  function ServerListFactory(
    List,
    ListConfirm,
    ServerAssign,
    Modal,
    $stateParams,
    $translate,
    _
  ) {
    return function () {
      var list = List("server").filter({
        group: $stateParams.group,
        switch: $stateParams.switch,
        client: $stateParams.client,
      });
      var confirm = ListConfirm(list, "server.modal.delete");

      list.bulk.add("Assign Client", handler(ServerAssign.client));
      list.bulk.add(
        $translate.instant("server.modal.billing.limits.TITLE"),
        handler(ServerAssign.billing.limits)
      );
      list.bulk.add("Assign Billing Date", handler(ServerAssign.billing.date));
      list.bulk.add("Suspend", handler(ServerAssign.suspend));
      list.bulk.add("Unsuspend", handler(ServerAssign.unsuspend));
      list.bulk.add(
        "Set Provisioning Hold",
        list.patch.bind(null, { provisioning_hold: true })
      );
      list.bulk.add(
        "Unset Provisioning Hold",
        list.patch.bind(null, { provisioning_hold: false })
      );
      list.bulk.add(
        $translate.instant("server.list.bulk.client_bmc_reset.SET"),
        list.patch.bind(null, { client_bmc_reset: true })
      );
      list.bulk.add(
        $translate.instant("server.list.bulk.client_bmc_reset.UNSET"),
        list.patch.bind(null, { client_bmc_reset: false })
      );
      list.bulk.add("Run Switch Commands", switchCommands);
      list.bulk.add("Delete", confirm.delete);
      list.bulk.add($translate.instant("server.modal.launch-kvm.TITLE"), handler(ServerAssign.launchKvm));
      return list;

      function switchCommands(items) {
        return Modal.make({
          templateUrl:
            "app/hardware/server/switch/switch.modal.bulk-commands.html",
          controller: "ServerSwitchModalBulkCommandsCtrl",
          resolve: {
            items: _.wrap(items),
          },
        }).open().result;
      }

      function handler(callback) {
        return function () {
          return callback.apply(null, arguments).then(fireChangeEvent);
        };
      }

      function fireChangeEvent(arg) {
        list.fire("change", arg);

        return arg;
      }
    };
  }
})();
