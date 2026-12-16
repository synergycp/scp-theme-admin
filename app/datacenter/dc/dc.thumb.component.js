(function () {
  'use strict';

  var RW = 12;    // rack width
  var RH = 26;    // rack height
  var GAP = 3;
  var PER_LINE = 20;
  var LABEL_W = 46;
  var LINE_H = RH + 12;

  angular
    .module('app.datacenter')
    .component('dcimDcThumb', {
      bindings: {
        racks: '<',
      },
      controller: 'DcimDcThumbCtrl',
    })
    .controller('DcimDcThumbCtrl', DcimDcThumbCtrl)
    ;

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /**
   * Datacenter card picture: one strip per rack row, one rack per box, filled by U used (pending in pink).
   * ponytail: rows, not a floor plan — phase 1 stores no floor positions; swap for the plan when it exists.
   *
   * @ngInject
   */
  function DcimDcThumbCtrl($element, $state, $translate) {
    var vm = this;

    vm.$onChanges = render;
    $element.on('click', function (event) {
      var rack = event.target.closest && event.target.closest('[data-rack]');
      if (rack) {
        event.stopPropagation();
        $state.go('app.datacenter.rack.view', {id: rack.getAttribute('data-rack')});
      }
    });

    function rows() {
      var byRow = {};
      _.each(vm.racks || [], function (rack) {
        var key = rack.row || '';
        (byRow[key] = byRow[key] || []).push(rack);
      });

      return _.map(_.keys(byRow).sort(), function (key) {
        return {name: key, racks: _.sortBy(byRow[key], 'name')};
      });
    }

    function rackSvg(rack, x, y) {
      var units = rack.units || 1;
      var pending = rack.pending ? units : rack.stats.pending;
      var installed = Math.max(0, rack.stats.used - (rack.pending ? rack.stats.used : rack.stats.pending));
      var ih = (RH - 2) * installed / units;
      var ph = (RH - 2) * Math.min(units, pending) / units;
      var title = rack.name + ' · ' + rack.stats.used + '/' + units + 'U' +
        (pending ? ' · ' + $translate.instant('datacenter.elevation.details.U_PENDING', {u: pending}) : '');

      return '<g class="rk" data-rack="' + rack.id + '"><title>' + esc(title) + '</title>' +
        '<rect x="' + x + '" y="' + y + '" width="' + RW + '" height="' + RH + '" rx="1.5" fill="#fff" stroke="' +
          (rack.pending ? '#E91E63' : '#233141') + '" stroke-width="1.2"' + (rack.pending ? ' stroke-dasharray="3 2"' : '') + '/>' +
        '<rect x="' + (x + 1) + '" y="' + (y + RH - 1 - ih) + '" width="' + (RW - 2) + '" height="' + ih + '" fill="#233141" fill-opacity=".45"/>' +
        (ph ? '<rect x="' + (x + 1) + '" y="' + (y + RH - 1 - ih - ph) + '" width="' + (RW - 2) + '" height="' + ph + '" fill="#E91E63" fill-opacity=".35"/>' : '') +
        '</g>';
    }

    function render() {
      var lines = [];
      _.each(rows(), function (row) {
        _.each(_.chunk(row.racks, PER_LINE), function (chunk, i) {
          lines.push({label: i === 0 ? row.name : '', racks: chunk});
        });
      });

      var width = LABEL_W + PER_LINE * (RW + GAP) + 8;
      var height = Math.max(3, lines.length) * LINE_H + 12;
      var s = '<svg class="dc-thumb-svg" viewBox="0 0 ' + width + ' ' + height + '" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><pattern id="dcg" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0L0 0 0 10" fill="none" stroke="#e6ebf0"/></pattern></defs>' +
        '<rect width="' + width + '" height="' + height + '" fill="url(#dcg)" stroke="#3a3f51" stroke-width="1.5"/>';

      _.each(lines, function (line, n) {
        var y = 8 + n * LINE_H;
        var stripW = line.racks.length * (RW + GAP) + GAP;
        s += '<rect x="' + (LABEL_W - GAP) + '" y="' + (y - 3) + '" width="' + stripW + '" height="' + (RH + 6) + '" rx="2" fill="#dde6e9"/>';
        if (line.label) {
          s += '<text x="6" y="' + (y + RH / 2 + 4) + '" font-size="9" font-family="Roboto Mono, monospace" fill="#3a3f51">' + esc(line.label) + '</text>';
        }
        _.each(line.racks, function (rack, i) {
          s += rackSvg(rack, LABEL_W + i * (RW + GAP), y);
        });
      });

      if (!lines.length) {
        s += '<text x="' + width / 2 + '" y="' + (height / 2 + 4) + '" text-anchor="middle" font-size="11" fill="#909FA7">' +
          esc($translate.instant('datacenter.dc.cards.NO_RACKS')) + '</text>';
      }

      $element.html(s + '</svg>');
    }
  }
})();
