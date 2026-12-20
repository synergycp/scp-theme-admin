(function () {
  "use strict";

  var INPUTS = {
    srv_id: "",
    nickname: "",
    provisioning_hold: false,
    client_bmc_reset: false,
    billing: {
      id: "",
      date: "",
      integration: {
        id: "",
      },
    },
    pxe_boot_mode: "LEGACY",
  };

  angular
    .module("app.hardware")
    .component("serverForm", {
      require: {},
      bindings: {
        isCreating: "=?",
        alwaysDirty: "=?",
        form: "=",
      },
      controller: "ServerFormCtrl as serverForm",
      transclude: true,
      templateUrl: "app/hardware/server/server.form.html",
    })
    .controller("ServerFormCtrl", ServerFormCtrl);

  /**
   * @ngInject
   */
  function ServerFormCtrl(
    _,
    $scope,
    Api,
    Select,
    Modal,
    Alert,
    ServerFormPort,
    ServerFormControl,
    MultiInput,
    $rootScope,
    ServerConfig,
    $stateParams,
    $q,
    $filter,
    moment
  ) {
    var serverForm = this;
    var $ports, $controls;

    serverForm.$onInit = init;
    serverForm.server = {};
    serverForm.input = _.clone(INPUTS);
    serverForm.cpu = Select("part?part_type=cpu");
    serverForm.mem = Select("part?part_type=mem");
    serverForm.disks = MultiInput(DiskSelector)
      .setMax(ServerConfig.MAX_DISKS)
      .add();
    serverForm.addOns = MultiInput(AddOnSelector).add();
    serverForm.ports = [];
    serverForm.ports.add = addPort;
    serverForm.ports.remove = removePort;
    serverForm.bandwidthModal = openBandwidthHelpModal;
    serverForm.maxBandwidthTypes = ["unmetered", "combined", "ingress", "egress"];
    serverForm.controls = [];
    serverForm.controls.add = addControl;
    serverForm.controls.remove = removeControl;
    serverForm.billing = {
      integration: Select("integration"),
      date: {
        value: "",
        options: {
          locale: {
            format: "MM/DD/YYYY h:mm A",
            cancelLabel: "Clear",
          },
          autoApply: true,
          autoUpdateInput: false,
          singleDatePicker: true,
          timePicker: true,
          timePickerIncrement: 30,
          eventHandlers: {
            "cancel.daterangepicker": function (ev, picker) {
              serverForm.billing.date.value = "";
            },
          },
        },
        empty: emptyBillingDate,
      },
    };
    serverForm.launchKvm = Select("server/launch/kvm");
    serverForm.launchKvm.load();
    serverForm.onLaunchKvmSelected = function () {
      serverForm.consoleImage.selected = null;
      serverForm.consoleImage.$dirty = true;
      serverForm.consoleTag.selected = null;
      serverForm.consoleTag.items = [];
      serverForm.consoleTag.$dirty = true;
    };
    serverForm.pxeBootModeTypes = {
      // The key corresponds to a translation key in server.form.pxe-boot-mode.type
      // The value corresponds to the API outputs for the enum ServerPXEBootMode
      LEGACY: "LEGACY",
      UEFI: "UEFI",
    };
    var consoleTypePending = null;
    serverForm.consoleImage = { items: [], selected: null, $dirty: false };
    serverForm.consoleTag = { items: [], selected: null, $dirty: false };
    serverForm.onConsoleImageSelected = function () {
      serverForm.consoleImage.$dirty = true;
      serverForm.consoleTag.selected = null;
      serverForm.consoleTag.items =
        (serverForm.consoleImage.selected && serverForm.consoleImage.selected.tags) || [];
      serverForm.consoleTag.$dirty = true;
    };
    serverForm.onConsoleTagSelected = function () {
      serverForm.consoleTag.$dirty = true;
    };
    Api.one("server/console/type").get().then(function (response) {
      serverForm.consoleImage.items = response.images || [];
      if (consoleTypePending) {
        applyConsoleTypePending();
      }
    });

    function applyConsoleTypePending() {
      var value = consoleTypePending;
      consoleTypePending = null;
      if (!value) return;
      var parts = value.split(":");
      if (parts.length !== 2) return;
      var image = _.find(serverForm.consoleImage.items, { value: parts[0] });
      if (!image) return;
      serverForm.consoleImage.selected = image;
      serverForm.consoleTag.items = image.tags || [];
      serverForm.consoleTag.selected = _.find(image.tags, { value: parts[1] }) || null;
    }

    //////////

    function init() {
      $scope.$watch("serverForm.billing.date.value", function () {
        serverForm.form.form["billing.date"].$dirty = true;
      });
      _.defaults(serverForm, {
        alwaysDirty: false,
        isCreating: false,
      });
      serverForm.form.getData = getData;
      fillFormInputs();

      if (!serverForm.form.on) {
        return;
      }

      serverForm.form
        .on("load", function (server) {
          if (server && server.id) {
            $ports = Api.all("server/" + server.id + "/port");
            $ports
              .getList()
              .then(storePorts)
              .then(storePortsBandwidth)
              .then(setFormPristine);
            $controls = Api.all("server/" + server.id + "/control");
            $controls.getList().then(storeControls).then(setFormPristine);
          }
        })
        .on(["load", "change", "created"], storeState)
        .on(["saving", "created"], function () {
          return serverForm.form.loader.during(
            savePorts()
              // Control Port Forwarding depends on port IP group so controls must come after.
              .then(saveControls, saveControls)
              .then(onCreated, onCreated)
          );

          function onCreated(exc) {
            setFormPristine();
            serverForm.form.fire("created.relations");
            if (exc) {
              throw exc;
            }
          }
        });
    }

    function emptyBillingDate() {
      serverForm.form.form["billing.date"].$dirty =
        serverForm.billing.date.value != "";
      serverForm.billing.date.value = "";
    }

    function addPort() {
      serverForm.ports.push(ServerFormPort(serverForm.ports.length));
    }

    function removePort(port) {
      if (port.id) {
        return confirmRemove(port)
          .then(removeFromDatabase)
          .then(removeFromList);
      }

      removeFromList();

      function removeFromDatabase() {
        return $ports.one("" + port.id).remove();
      }

      function removeFromList() {
        _.remove(serverForm.ports, port);
      }
    }

    function addControl() {
      serverForm.controls.push(ServerFormControl());
    }

    function removeControl(control) {
      if (control.id) {
        return confirmRemoveControl(control)
          .then(removeFromList)
          .then(removeFromDatabase);
      }

      removeFromList();

      function removeFromDatabase() {
        return $controls.one("" + control.id).remove();
      }

      function removeFromList() {
        _.remove(serverForm.controls, control);
      }
    }

    function confirmRemoveControl(control) {
      return Modal.confirm(
        [control.original],
        "server.form.control.remove"
      ).open().result;
    }

    function confirmRemove(port) {
      return Modal.confirm([port.original], "server.form.port.remove").open()
        .result;
    }

    function storePorts(response) {
      _.each(response, function (portData) {
        var port = ServerFormPort(serverForm.ports.length);

        port.fromExisting(portData, serverForm.server);
        port.loadEntities();
        serverForm.ports.push(port);
      });
    }

    function storePortsBandwidth() {
      return $q.all(
        _.map(serverForm.ports, function (port) {
          return $ports
            .get(port.id + "/bandwidth/usage")
            .then(function (bandwidthData) {
              if (bandwidthData.data[0]) {
                port.bandwidthUsage = bandwidthData.data[0];
                port.max_bandwidth = $filter("bitsToSize")(
                  bandwidthData.data[0].max
                );
                port.max_bandwidth_type =
                  bandwidthData.data[0].type || "combined";
              }
            });
        })
      );
    }

    function storeControls(response) {
      _.each(response, function (controlData) {
        var control = ServerFormControl();

        control.fromExisting(controlData);
        serverForm.controls.push(control);
      });
    }

    function fillFormInputs() {
      _.assign(serverForm.server, serverForm.form.input);
      _.overwrite(serverForm.input, serverForm.form.input);
    }

    function storeState(response) {
      $ports = Api.all("server/" + response.id + "/port");
      $controls = Api.all("server/" + response.id + "/control");
      serverForm.server = response;
      $rootScope.$evalAsync(function () {
        fillFormInputs();

        storeMulti(response.disks, serverForm.disks);
        storeMulti(response.addons, serverForm.addOns);

        serverForm.cpu.selected = response.cpu;
        serverForm.mem.selected = response.mem;
        serverForm.billing.integration.selected = response.billing.integration;
        if (response.launch_kvm) {
          serverForm.launchKvm.selected = response.launch_kvm;
        }
        if (response.console_type) {
          consoleTypePending = response.console_type;
          if (serverForm.consoleImage.items.length) {
            applyConsoleTypePending();
          }
        }

        serverForm.billing.date.value = response.billing.date
          ? Date.parse(response.billing.date)
          : "";
        serverForm.form.form["billing.date"].$dirty = false;
      });
    }

    function storeMulti(items, target) {
      target.items.splice(items.length);
      _.map(items, change);

      // Always guarantee at least one input.
      if (!items.length) {
        target.add();
      }
      target.$dirty = false;

      function change(item, key) {
        if (!hasChanged(item, key)) {
          return;
        }

        target.add(item, key);
      }

      function hasChanged(item, key) {
        var currentSelector = target.items[key];
        if (!currentSelector) {
          return true;
        }

        var selected = currentSelector.selected;
        return !selected || selected.id != item.id;
      }
    }

    function savePorts() {
      return _.reduce(
        serverForm.ports,
        function (previousRequest, port, portIndex) {
          return previousRequest.then(
            savePortChanges.bind(null, port, portIndex)
          );
        },
        $q.when()
      );
    }

    function savePortChanges(port, portIndex) {
      var portData = port.data();
      var portPrefix = "port-" + portIndex + ".";
      var switchId = portData.switch.id;
      var switchPortId = portData.switch.port.id;
      var speedId = portData.switch.speed.id;

      var dirtySwitchPort =
        serverForm.alwaysDirty ||
        port.switch.$dirty ||
        port.switch.port.$dirty ||
        port.switch.speed.$dirty;

      return $q
        .all([
          updateServerPort()
            .then(updateSwitchPort)
            .then(updatePortBandwidth)
            .then(updateEntities),
        ])
        .then(port.$setPristine);

      function updateSwitchPort() {
        if (!dirtySwitchPort || !switchId || !switchPortId) {
          return $q.when();
        }

        return Api.one("switch/" + switchId + "/port/" + switchPortId).patch({
          port_speed_id: speedId || null,
          owner: {
            type: "server.port",
            id: port.id,
          },
        });
      }

      function updateEntities() {
        // Remove entities first so that VLANs don't conflict.
        if (!serverForm.isCreating) {
          return _.reduce(
            portData.entities.remove,
            function (promise, entity) {
              return promise.then(entity.removeOwner);
            },
            $q.when()
          ).then(addEntities);
        }

        return addEntities();

        function addEntities() {
          return _.reduce(
            portData.entities.add,
            function (promise, entity) {
              return promise.then(function () {
                return entity.setOwner(port);
              });
            },
            $q.when()
          )
            .then(port.setServer.bind(port, serverForm.server))
            .then(port.loadEntities);
        }
      }

      function updateServerPort() {
        var data = {
          mac:
            serverForm.alwaysDirty ||
            serverForm.form.form[portPrefix + "mac"].$dirty
              ? port.input.mac
              : undefined,
          group_id:
            serverForm.alwaysDirty || port.group.$dirty
              ? port.group.getSelected("id")
              : undefined,
        };

        if (!_(data).values().reject(isUndefined).value().length) {
          return $q.when();
        }

        if (port.id && !serverForm.isCreating) {
          return $ports
            .one("" + port.id)
            .patch(data)
            .then(updateExisting);
        }

        return $ports.post(data).then(updateExisting);

        function updateExisting(response) {
          port.fromExisting(response, serverForm.server);
          return response;
        }
      }

      function updatePortBandwidth() {
        var fields = serverForm.form.form;
        var maxField = fields[portPrefix + "max_bandwidth"];
        var typeField = fields[portPrefix + "max_bandwidth_type"];

        if (
          !serverForm.alwaysDirty &&
          !(maxField && maxField.$dirty) &&
          !(typeField && typeField.$dirty) &&
          !fields["billing.date"].$dirty
        ) {
          return;
        }

        // Unmetered is having no max bandwidth at all.
        if (port.max_bandwidth_type === "unmetered") {
          if (!port.bandwidthUsage) {
            return;
          }

          return $ports
            .one(port.id + "/bandwidth/usage/" + port.bandwidthUsage.id)
            .remove()
            .then(function () {
              port.bandwidthUsage = null;
              port.max_bandwidth = "";
            });
        }

        var startDate = serverForm.billing.date
          ? moment(serverForm.billing.date.value).toISOString()
          : undefined;

        // The API is expecting the value in bits and the frontend takes in bytes if it's an integer,
        // otherwise the string is passed through and the backend parses it.
        var maxBandwidth =
          port.max_bandwidth === "" || isNaN(port.max_bandwidth)
            ? port.max_bandwidth
            : port.max_bandwidth * 8;
        var data = {
          max: maxBandwidth,
          type: port.max_bandwidth_type,
          started_at: startDate,
        };

        if (
          port.id &&
          !serverForm.isCreating &&
          port.bandwidthUsage &&
          !port.switch.port.$dirty
        ) {
          return $ports
            .one(port.id + "/bandwidth/usage/" + port.bandwidthUsage.id)
            .patch(data);
        }

        return $ports
          .all(port.id + "/bandwidth/usage")
          .post(data)
          .then(function (bandwidthData) {
            port.bandwidthUsage = bandwidthData.response.data;
            port.max_bandwidth = $filter("bitsToSize")(
              bandwidthData.response.data.max
            );
          });
      }
    }

    function saveControls(exc) {
      return $q
        .all(_.map(serverForm.controls, saveControlChanges))
        .then(function () {
          if (exc) {
            throw exc;
          }
        });
    }

    function saveControlChanges(control, controlIndex) {
      var controlPrefix = "control-" + controlIndex + ".";

      return $q.all([updateServerControl()]).then(control.$setPristine);

      function updateServerControl() {
        var form = serverForm.form.form;
        var data = {
          hostname:
            serverForm.alwaysDirty ||
            (form[controlPrefix + "hostname"] || {}).$dirty
              ? control.input.hostname
              : undefined,
          client_user:
            serverForm.alwaysDirty ||
            (form[controlPrefix + "client.username"] || {}).$dirty
              ? control.input.client.username
              : undefined,
          client_password:
            serverForm.alwaysDirty ||
            (form[controlPrefix + "client.password"] || {}).$dirty
              ? control.input.client.password
              : undefined,
          admin_user:
            serverForm.alwaysDirty ||
            (form[controlPrefix + "admin.username"] || {}).$dirty
              ? control.input.admin.username
              : undefined,
          admin_password:
            serverForm.alwaysDirty ||
            (form[controlPrefix + "admin.password"] || {}).$dirty
              ? control.input.admin.password
              : undefined,
          type:
            serverForm.alwaysDirty || control.type.$dirty
              ? {
                  id: control.type.getSelected("id"),
                }
              : undefined,
          port_forwarding_type:
            serverForm.alwaysDirty ||
            (form[controlPrefix + "port_forwarding_type"] || {}).$dirty
              ? control.input.port_forwarding_type
              : undefined,
          trust_certificate_on_first_use:
            serverForm.alwaysDirty ||
            control.input.trust_certificate_on_first_use !==
              ((control.original || {}).trust_certificate_on_first_use !== false)
              ? control.input.trust_certificate_on_first_use
              : undefined,
          reset_certificate: control.input.reset_certificate ? true : undefined,
        };

        if (!_(data).values().reject(isUndefined).value().length) {
          return $q.when();
        }

        if (control.id && !serverForm.isCreating) {
          return $controls
            .one("" + control.id)
            .patch(data)
            .then(updateExisting);
        }

        return $controls.post(data).then(updateExisting);

        function updateExisting(response) {
          control.fromExisting(response, true);
          return response;
        }
      }
    }

    function getData() {
      var data = cloneInputs(serverForm.input);
      var $partsDirty =
        serverForm.alwaysDirty ||
        serverForm.disks.$dirty ||
        serverForm.addOns.$dirty ||
        serverForm.cpu.$dirty ||
        serverForm.mem.$dirty;
      if ($partsDirty) {
        data.disks = ids(serverForm.disks);
        data.addons = ids(serverForm.addOns);
        data.cpu = serverForm.cpu.getSelected("id") || null;
        data.mem = serverForm.mem.getSelected("id") || null;
      }
      if (serverForm.alwaysDirty || serverForm.launchKvm.$dirty) {
        data.launch_kvm = serverForm.launchKvm.getSelected("value") || null;
      }
      if (
        serverForm.alwaysDirty ||
        serverForm.consoleImage.$dirty ||
        serverForm.consoleTag.$dirty
      ) {
        var img = serverForm.consoleImage.selected;
        var tag = serverForm.consoleTag.selected;
        data.console_type = img && tag ? img.value + ":" + tag.value : null;
      }
      data.billing = data.billing || {};
      var integration = serverForm.billing.integration;
      if (integration.$dirty) {
        data.billing.integration = {
          id: integration.getSelected("id") || null,
        };

        if (!data.billing.integration.id) {
          data.billing.id = null;
        }
      }

      if (typeof data.billing.date !== "undefined") {
        data.billing.date = serverForm.billing.date.value
          ? moment(serverForm.billing.date.value).toISOString()
          : null;
      }

      if (_.isEmpty(data.billing)) {
        delete data.billing;
      }

      serverForm.ports.map(function (port) {
        var portData = port.data();
        var switchId = portData.switch.id;
        var switchPortId = portData.switch.port.id;

        if (!switchId || !switchPortId) {
          Alert.warning("Please specify a switch port.");
          throw new Error("Please specify a switch port.");
        }
      });

      return data;
    }

    function cloneInputs(input, keyPrefix) {
      var ignore = ["billing.integration.name", "billing.integration"];
      var resObj = {};
      _.forOwn(input, function (value, key) {
        var keyWithPrefix = keyPrefix ? keyPrefix + "." + key : key;
        try {
          // throw error in console if input is not named properly
          if (_.isObject(value)) {
            var tmp = cloneInputs(value, keyWithPrefix);
            !_.isEmpty(tmp) && (resObj[key] = tmp);
          } else if (ignore.indexOf(keyWithPrefix) === -1) {
            if (
              serverForm.alwaysDirty ||
              serverForm.form.form[keyWithPrefix].$dirty
            ) {
              resObj[key] = value;
            }
          }
        } catch (e) {
          console.error(
            'Error. Input field "' +
              keyWithPrefix +
              '" is not named properly inside form. Each input should have name attribute set. Use dot notation names for fields that are inside of nested objects in INPUTS object.'
          );
        }
      });
      return resObj;
    }

    function ids(multi) {
      return _(multi.items).map("selected.id").filter().value();
    }

    function DiskSelector(selected) {
      var select = Select("part?part_type=disk");
      select.selected = selected || null;
      select.load();

      return select;
    }

    function AddOnSelector(selected) {
      var select = Select("part?part_type=add-on");
      select.selected = selected || null;
      select.load();

      return select;
    }

    function setFormPristine() {
      serverForm.disks.$dirty =
        serverForm.addOns.$dirty =
        serverForm.cpu.$dirty =
        serverForm.mem.$dirty =
          false;
      serverForm.billing.integration.$dirty = false;
      serverForm.launchKvm.$dirty = false;
      serverForm.consoleImage.$dirty = false;
      serverForm.consoleTag.$dirty = false;
      _.each(serverForm.ports, function (port) {
        port.$setPristine();
      });
      _.each(serverForm.form.form, function (field, key) {
        if (field && field.$setDirty) {
          field.$setDirty(false);
        }
      });
      serverForm.form.form.$setPristine();
    }

    function openBandwidthHelpModal() {
      var lang = "server.form.billing.max_bandwidth.modal";
      return Modal.information(lang)
        .open()
        .result.then(
          function () {},
          function (res) {}
        );
    }
  }

  function isUndefined(val) {
    return typeof val === "undefined";
  }
})();
