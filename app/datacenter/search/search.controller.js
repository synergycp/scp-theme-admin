(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .controller('DcimFindSpaceCtrl', DcimFindSpaceCtrl)
    ;

  /**
   * Find space: GET placement/search with height / depth / face / power / site; the form lives in the URL so a
   * search can be shared or reloaded.
   *
   * @ngInject
   */
  function DcimFindSpaceCtrl(Api, Permission, DcimGeometry, $state, $stateParams, $translate, _) {
    var vm = this;

    vm.input = {
      size: $stateParams.size ? +$stateParams.size : 1,
      depth: $stateParams.depth || 'full',
      face: $stateParams.face || '',
      watts: $stateParams.watts !== undefined && $stateParams.watts !== null && $stateParams.watts !== '' ? +$stateParams.watts : null,
      site: siteFromParams(),
    };
    vm.sites = [];
    vm.results = null;
    vm.excluded = null;
    vm.loading = false;
    vm.canPlace = false;

    vm.search = search;
    vm.slotLabel = slotLabel;
    vm.slotParam = slotParam;
    vm.mostExcludedBy = mostExcludedBy;

    Permission.map().then(function (map) {
      vm.canPlace = !!_.get(map, 'datacenter.racks.write');
    });
    Api.all('datacenter').getList({showall: 1}).then(function (datacenters) {
      vm.sites = sites(datacenters);
    });

    if ($stateParams.size) {
      run();
    }

    function siteFromParams() {
      if ($stateParams.datacenter) {
        return 'dc:' + $stateParams.datacenter;
      }

      return $stateParams.city ? 'city:' + $stateParams.city : null;
    }

    // One select: each city ("All in <city>") followed by its datacenters.
    function sites(datacenters) {
      var out = [];
      _.forEach(_.groupBy(_.sortBy(datacenters, ['city', 'name']), 'city'), function (dcs, city) {
        out.push({value: 'city:' + city, label: city, group: city});
        dcs.forEach(function (dc) {
          out.push({value: 'dc:' + dc.id, label: dc.name, group: city});
        });
      });

      return out;
    }

    function params() {
      var site = vm.input.site || '';

      return {
        size: vm.input.size,
        depth: vm.input.depth,
        face: vm.input.depth === 'half' && vm.input.face ? vm.input.face : null,
        watts: vm.input.watts === null || vm.input.watts === '' ? null : vm.input.watts,
        datacenter: site.indexOf('dc:') === 0 ? site.slice(3) : null,
        city: site.indexOf('city:') === 0 ? site.slice(5) : null,
      };
    }

    function search() {
      $state.go('.', params(), {notify: false});
      run();
    }

    function run() {
      vm.loading = true;

      return Api.all('placement/search').getList(_.omitBy(params(), _.isNil)).then(function (rows) {
        vm.results = rows;
        vm.excluded = (rows.meta && rows.meta.excluded) || {space: 0, power: 0};
      }).finally(function () {
        vm.loading = false;
      });
    }

    function slotLabel(slot) {
      return DcimGeometry.range(slot.u, slot.size) + ' · ' + $translate.instant('datacenter.face.LABEL_' + slot.face);
    }

    // Elevation ?slot= param: u,size,depth,face[,watts].
    function slotParam(candidate) {
      var s = candidate.slot;
      var parts = [s.u, s.size, s.depth, s.face];
      if (vm.input.watts !== null && vm.input.watts !== '') {
        parts.push(vm.input.watts);
      }

      return parts.join(',');
    }

    function mostExcludedBy() {
      if (!vm.excluded || (!vm.excluded.space && !vm.excluded.power)) {
        return null;
      }

      return vm.excluded.power > vm.excluded.space ? 'power' : 'space';
    }
  }
})();
