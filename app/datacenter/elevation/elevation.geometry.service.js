(function () {
  'use strict';

  angular
    .module('app.datacenter')
    .constant('DCIM_UNIT_PX', 20)
    .factory('DcimGeometry', DcimGeometryFactory)
    ;

  /**
   * Pure rack geometry, no DOM. Items: {id, u, size, depth: 'half'|'full', face: 'front'|'back'}.
   * conflict() mirrors the API's PlacementRules.
   *
   * @ngInject
   */
  function DcimGeometryFactory(DCIM_UNIT_PX) {
    return {
      occupied: occupied,
      conflict: conflict,
      uAt: uAt,
      clampRange: clampRange,
      y: y,
      range: range,
    };

    function covers(item, face) {
      return item.depth === 'full' || item.face === face;
    }

    function occupied(items, face) {
      var set = new Set();
      (items || []).forEach(function (item) {
        if (!covers(item, face)) {
          return;
        }
        for (var u = item.u; u < item.u + item.size; u++) {
          set.add(u);
        }
      });

      return set;
    }

    function conflict(candidate, items) {
      var top = candidate.u + candidate.size - 1;

      return _.find(items, function (other) {
        if (candidate.id && other.id === candidate.id) {
          return false;
        }
        var overlaps = !(top < other.u || candidate.u > other.u + other.size - 1);
        var sameSpace = candidate.depth === 'full' || other.depth === 'full' || candidate.face === other.face;

        return overlaps && sameSpace;
      }) || null;
    }

    /**
     * U under an SVG y coordinate (U1 at the bottom).
     */
    function uAt(yPx, units) {
      var u = units - Math.floor((yPx - 1) / DCIM_UNIT_PX);

      return Math.max(1, Math.min(units, u));
    }

    /**
     * Walk from u0 towards u and stop before the first occupied U.
     */
    function clampRange(u0, u, occupiedSet) {
      var step = u >= u0 ? 1 : -1;
      var last = u0;
      for (var k = u0 + step; step > 0 ? k <= u : k >= u; k += step) {
        if (occupiedSet.has(k)) {
          break;
        }
        last = k;
      }

      return last;
    }

    /**
     * Top y of an item spanning u..u+size-1.
     */
    function y(u, size, units) {
      return (units - (u + size - 1)) * DCIM_UNIT_PX + 1;
    }

    function range(u, size) {
      return size > 1 ? 'U' + u + '–U' + (u + size - 1) : 'U' + u;
    }
  }
})();
