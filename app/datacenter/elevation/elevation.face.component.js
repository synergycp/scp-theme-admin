(function () {
  'use strict';

  var FW = 250;   // face width
  var RAIL = 14;  // rail width
  var tr = function (key) { return key; }; // $translate.instant, set by the controllers below

  angular
    .module('app.datacenter')
    .component('dcimElevationFace', {
      bindings: {
        rack: '<',
        items: '<',
        face: '@',
        highlight: '<',
        slot: '<',
        canEdit: '<',
        onSelectRange: '&',
        onSelectItem: '&',
        onEditItem: '&',
      },
      controller: 'DcimElevationFaceCtrl',
    })
    .controller('DcimElevationFaceCtrl', DcimElevationFaceCtrl)
    .component('dcimElevationRuler', {
      bindings: {
        rack: '<',
        items: '<',
        highlight: '<',
      },
      controller: 'DcimElevationRulerCtrl',
    })
    .controller('DcimElevationRulerCtrl', DcimElevationRulerCtrl)
    ;

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function trunc(text, max) {
    text = String(text || '');

    return text.length > max ? text.slice(0, max - 1) + '…' : text;
  }

  function color(type) {
    return 'var(--dcim-' + type + ')';
  }

  /**
   * Name shown on an item: the linked device when visible, else the item label.
   */
  function label(item) {
    if (item.device && item.device.hidden) {
      return tr('datacenter.elevation.NO_ACCESS', {type: tr('datacenter.type.' + item.type)});
    }

    return item.device && item.device.name ? item.device.name : item.name;
  }

  /**
   * @ngInject
   */
  function DcimElevationFaceCtrl($element, $scope, $translate, DcimGeometry, DCIM_UNIT_PX, DCIM_RAIL_PX) {
    tr = $translate.instant;
    var vm = this;
    var drag = null;

    vm.$onChanges = render;
    vm.$postLink = bind;

    function units() {
      return vm.rack ? vm.rack.units : 0;
    }

    function render() {
      if (!vm.rack) {
        return;
      }

      var n = units();
      var UH = DCIM_UNIT_PX;
      var H = n * UH + 2;
      var face = vm.face;
      var other = face === 'front' ? 'back' : 'front';
      var items = vm.items || [];
      var occ = DcimGeometry.occupied(items, face);
      var RP = DCIM_RAIL_PX;
      var SW = FW + 2 * RP;
      var s = '<svg class="dcim-elev" viewBox="0 0 ' + SW + ' ' + H + '" width="' + SW + '" height="' + H + '">';

      s += '<defs>' +
        '<pattern id="rh-' + face + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/></pattern>' +
        '<pattern id="pp-' + face + '" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#37474f" stroke-opacity=".18" stroke-width="2"/></pattern>' +
        '</defs>';
      s += zeroU(items, face, n * UH + 2, RP) + '<g transform="translate(' + RP + ' 0)">';
      s += '<rect width="' + FW + '" height="' + H + '" fill="var(--dcim-rack-bg)"/>' +
        '<rect width="' + RAIL + '" height="' + H + '" fill="var(--dcim-rail)"/>' +
        '<rect x="' + (FW - RAIL) + '" width="' + RAIL + '" height="' + H + '" fill="var(--dcim-rail)"/>';

      for (var u = 1; u <= n; u++) {
        var uy = (n - u) * UH + 1;
        s += '<line x1="' + RAIL + '" x2="' + (FW - RAIL) + '" y1="' + uy + '" y2="' + uy + '" stroke="#dfe5ea"/>';
        [RAIL / 2, FW - RAIL / 2].forEach(function (hx) {
          [0.2, 0.5, 0.8].forEach(function (k) {
            s += '<rect x="' + (hx - 2) + '" y="' + (uy + UH * k - 2) + '" width="4" height="4" rx="1" fill="var(--dcim-hole)"/>';
          });
        });
      }

      // Half-depth gear on the other face leaves this face free: show a ghost.
      items.forEach(function (it) {
        if (it.depth !== 'half' || it.face !== other) {
          return;
        }
        for (var k = 0; k < it.size; k++) {
          if (occ.has(it.u + k)) {
            return;
          }
        }
        var gy = DcimGeometry.y(it.u, it.size, n);
        s += '<g class="ghost"><rect x="' + (RAIL + 2) + '" y="' + (gy + 1) + '" width="' + (FW - 2 * RAIL - 4) + '" height="' + (it.size * UH - 2) + '" rx="2" fill="none" stroke="#b0bec5" stroke-dasharray="3 3"/>' +
          '<text x="' + (RAIL + 8) + '" y="' + (gy + 13.5) + '">' + esc(tr('datacenter.elevation.GHOST', {face: tr('datacenter.face.' + other), name: trunc(label(it), 16)})) + '</text></g>';
      });

      items.forEach(function (it) {
        if (!(it.size > 0) || !(it.face === face || it.depth === 'full')) {
          return;
        }
        var iy = DcimGeometry.y(it.u, it.size, n);
        var h = it.size * UH - 2;
        var rear = it.depth === 'full' && it.face !== face;
        var meta = (it.pending ? tr('datacenter.elevation.PENDING') + ' · ' : '') + it.size + 'U · ' + (rear ? tr('datacenter.face.back') : tr('datacenter.depth.' + it.depth));
        var x = RAIL + 2;
        var w = FW - 2 * RAIL - 4;
        var sub = tr('datacenter.type.' + it.type) + (it.pending && it.expected_on ? ' · ' + tr('datacenter.elevation.EXPECTED', {date: it.expected_on}) : '');
        var linked = it.device && !it.device.hidden;

        s += '<g class="item' + (rear ? ' rear' : '') + (it.pending ? ' pending' : '') + (linked ? ' linked' : '') +
          (vm.highlight === it.id ? ' hl' : '') + '" data-id="' + it.id + '">' +
          '<title>' + esc(label(it)) + ' · ' + esc(DcimGeometry.range(it.u, it.size) + ' · ' + meta + (linked ? ' · ' + tr('datacenter.elevation.CLICK_TO_MANAGE') : '')) + '</title>' +
          '<rect class="body" x="' + x + '" y="' + (iy + 1) + '" width="' + w + '" height="' + h + '" rx="2" fill="' + color(it.type) + '"/>' +
          (it.pending ? '<rect x="' + x + '" y="' + (iy + 1) + '" width="' + w + '" height="' + h + '" rx="2" fill="url(#pp-' + face + ')" pointer-events="none"/>' : '') +
          (rear ? '<rect x="' + x + '" y="' + (iy + 1) + '" width="' + w + '" height="' + h + '" rx="2" fill="url(#rh-' + face + ')"/>' : '') +
          '<text class="it-name" x="' + (RAIL + 8) + '" y="' + (iy + 14) + '">' + esc(trunc(label(it), 20)) + '</text>' +
          (it.size > 1 ? '<text class="it-sub" x="' + (RAIL + 8) + '" y="' + (iy + 28) + '">' + esc(trunc(sub, 30)) + '</text>' : '') +
          '<text class="it-meta" x="' + (FW - RAIL - 24) + '" y="' + (iy + 14) + '" text-anchor="end">' + esc(meta) + '</text>' +
          (vm.canEdit ? '<g class="it-edit" data-edit="' + it.id + '" transform="translate(' + (FW - RAIL - 12) + ' ' + (iy + 10) + ')"><title>' + esc(tr('datacenter.slot.TITLE_EDIT')) + '</title><circle r="7.5"/><path d="M-3 2.7l4.5-4.5 1.3 1.3-4.5 4.5H-3z"/></g>' : '') +
          '</g>';
      });

      // Proposed slot from Find space (?slot=): dashed outline on the face(s) it would occupy.
      if (vm.slot && (vm.slot.face === face || vm.slot.depth === 'full')) {
        var sy = DcimGeometry.y(vm.slot.u, vm.slot.size, n);
        s += '<rect class="slot-proposal" x="' + (RAIL + 1) + '" y="' + (sy + 1) + '" width="' + (FW - 2 * RAIL - 2) + '" height="' + (vm.slot.size * UH - 2) + '" rx="2" fill="var(--dcim-select)" fill-opacity=".15" stroke="var(--dcim-select)" stroke-width="2" stroke-dasharray="6 3" pointer-events="none"/>';
      }

      if (vm.rack.pending) {
        s += '<rect width="' + FW + '" height="' + H + '" fill="url(#pp-' + face + ')" pointer-events="none"/>' +
          '<rect x="1" y="1" width="' + (FW - 2) + '" height="' + (H - 2) + '" fill="none" stroke="var(--dcim-reservation)" stroke-width="2" stroke-dasharray="7 4" pointer-events="none"/>';
      }

      if (drag) {
        var a = Math.min(drag.u0, drag.u1);
        var b = Math.max(drag.u0, drag.u1);
        var dy = (n - b) * UH + 1;
        s += '<rect x="' + (RAIL + 1) + '" y="' + dy + '" width="' + (FW - 2 * RAIL - 2) + '" height="' + ((b - a + 1) * UH) + '" fill="var(--dcim-select)" fill-opacity=".2" stroke="var(--dcim-select)" stroke-width="1.5" pointer-events="none"/>' +
          '<text class="drag-label" x="' + FW / 2 + '" y="' + (dy + (b - a + 1) * UH / 2 + 4) + '" text-anchor="middle" pointer-events="none">' + (b - a + 1) + 'U · ' + DcimGeometry.range(a, b - a + 1) + '</text>';
      }

      $element[0].innerHTML = s + '</g></svg>';
    }

    /**
     * Left and right side-rail strips outside the U area; this face's 0U items split each strip top-down.
     */
    function zeroU(items, face, H, RP) {
      var s = '';
      ['left', 'right'].forEach(function (rail) {
        var x = rail === 'left' ? 0 : FW + RP;
        var here = items.filter(function (it) {
          return it.size === 0 && it.face === face && it.rail === rail;
        });
        var h = here.length ? H / here.length : 0;
        s += '<rect class="rail0" x="' + x + '" width="' + RP + '" height="' + H + '" fill="var(--dcim-rail)" fill-opacity=".5"/>';
        here.forEach(function (it, k) {
          var cy = k * h + h / 2;
          s += '<g class="item zero-u' + (it.pending ? ' pending' : '') + (vm.highlight === it.id ? ' hl' : '') + '" data-id="' + it.id + '">' +
            '<title>' + esc(label(it) + ' · 0U · ' + tr('datacenter.rail.' + rail)) + '</title>' +
            '<rect class="body" x="' + (x + 2) + '" y="' + (k * h + 2) + '" width="' + (RP - 4) + '" height="' + (h - 4) + '" rx="2" fill="' + color(it.type) + '"/>' +
            '<text class="it-name" text-anchor="middle" transform="translate(' + (x + RP / 2 + 3.5) + ' ' + cy + ') rotate(-90)">' + esc(trunc(label(it), Math.max(3, Math.floor(h / 7)))) + '</text>' +
            '</g>';
        });
      });

      return s;
    }

    function svgY(event) {
      var svg = $element[0].querySelector('svg');
      var rect = svg.getBoundingClientRect();

      return (event.clientY - rect.top) / rect.height * (units() * DCIM_UNIT_PX + 2);
    }

    function itemFrom(target) {
      var g = target.closest && target.closest('.item');

      return g ? _.find(vm.items, {id: +g.getAttribute('data-id')}) : null;
    }

    function bind() {
      var el = $element[0];

      el.addEventListener('click', function (event) {
        var edit = event.target.closest && event.target.closest('.it-edit');
        var item = itemFrom(event.target);
        if (!item) {
          return;
        }
        $scope.$apply(function () {
          (edit ? vm.onEditItem : vm.onSelectItem)({item: item});
        });
      });

      el.addEventListener('pointerdown', function (event) {
        var onRail = event.target.closest && event.target.closest('.rail0');
        if (!vm.canEdit || event.button !== 0 || onRail || itemFrom(event.target) || !el.querySelector('svg')) {
          return;
        }
        var u = DcimGeometry.uAt(svgY(event), units());
        if (DcimGeometry.occupied(vm.items, vm.face).has(u)) {
          return;
        }
        el.setPointerCapture(event.pointerId);
        drag = {u0: u, u1: u};
        render();
      });

      el.addEventListener('pointermove', function (event) {
        if (!drag) {
          return;
        }
        var u = DcimGeometry.uAt(svgY(event), units());
        var u1 = DcimGeometry.clampRange(drag.u0, u, DcimGeometry.occupied(vm.items, vm.face));
        if (u1 !== drag.u1) {
          drag.u1 = u1;
          render();
        }
      });

      el.addEventListener('pointerup', function () {
        if (!drag) {
          return;
        }
        var range = {face: vm.face, u: Math.min(drag.u0, drag.u1), size: Math.abs(drag.u1 - drag.u0) + 1};
        drag = null;
        render();
        $scope.$apply(function () {
          vm.onSelectRange(range);
        });
      });
    }
  }

  /**
   * U numbers and a depth profile: full-depth items span both halves, half-depth items one side (F | R).
   *
   * @ngInject
   */
  function DcimElevationRulerCtrl($element, DcimGeometry, DCIM_UNIT_PX) {
    var vm = this;

    vm.$onChanges = function () {
      if (!vm.rack) {
        return;
      }
      var n = vm.rack.units;
      var UH = DCIM_UNIT_PX;
      var H = n * UH + 2;
      var W = 84;
      var PX = 30;
      var PW = 50;
      var s = '<svg class="dcim-ruler" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">' +
        '<rect x="' + PX + '" width="' + PW + '" height="' + H + '" fill="var(--dcim-rack-bg)"/>';

      for (var u = 1; u <= n; u++) {
        var uy = (n - u) * UH + 1;
        var major = u % 5 === 0 || u === 1;
        s += '<text class="u' + (major ? ' maj' : '') + '" x="' + (PX - 6) + '" y="' + (uy + 14) + '" text-anchor="end">' + u + '</text>' +
          '<line x1="' + PX + '" x2="' + (PX + PW) + '" y1="' + uy + '" y2="' + uy + '" stroke="#dfe5ea"/>';
      }
      s += '<line x1="' + (PX + PW / 2) + '" x2="' + (PX + PW / 2) + '" y1="0" y2="' + H + '" stroke="#b0bec5" stroke-dasharray="2 3"/>';

      (vm.items || []).forEach(function (it) {
        if (!(it.size > 0)) {
          return;
        }
        var iy = DcimGeometry.y(it.u, it.size, n);
        var x = it.depth === 'full' || it.face === 'front' ? PX + 1 : PX + PW / 2 + 1;
        var w = it.depth === 'full' ? PW - 2 : PW / 2 - 2;
        s += '<rect x="' + x + '" y="' + (iy + 1) + '" width="' + w + '" height="' + (it.size * UH - 2) + '" rx="1.5" fill="' + color(it.type) + '"' +
          (it.pending ? ' fill-opacity=".3" stroke="' + color(it.type) + '" stroke-dasharray="2 2"' : '') +
          (vm.highlight === it.id ? ' stroke="var(--dcim-highlight)" stroke-width="2"' : '') + '/>';
      });

      $element[0].innerHTML = s + '</svg>';
    };
  }
})();
