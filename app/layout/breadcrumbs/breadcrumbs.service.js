(function () {
  'use strict';

  // Fields tried, in order, when naming a record in the trail.
  var RECORD_FIELDS = ['name', 'srv_id', 'username', 'email', 'nickname', 'slug'];
  // Child states that act as the index page of their parent.
  var INDEX_STATES = ['list', 'home'];
  // Child states a record's own crumb links to.
  var RECORD_STATES = ['manage', 'edit'];
  var ROOT = 'app';
  var PACKAGES = 'pkg';

  angular
    .module('app.layout.breadcrumbs')
    .factory('Breadcrumbs', makeBreadcrumbs);

  /**
   * [BA-60] Builds the breadcrumb trail of the current page from the state
   * hierarchy: menu section / index page / record / current page.
   *
   * @ngInject
   */
  function makeBreadcrumbs($rootScope, $state, Nav, _) {
    // Record names by state name: { key: <state + parameter values>, text }.
    var names = {};
    var Breadcrumbs = {
      items: [],
      refresh: refresh,
      record: record,
    };

    $rootScope.$on('$stateChangeSuccess', refresh);
    refresh();

    return Breadcrumbs;

    //////////

    /**
     * Call while the page of a record is being set up. Returns a function
     * that takes the loaded record and shows its name in the trail.
     *
     * @return {function(Object)}
     */
    function record() {
      var target = recordState();

      set.id = target && target.id;

      return set;

      function set(data) {
        var text = target && nameOf(data);

        if (!text) {
          return;
        }

        names[target.name] = {
          key: target.key,
          text: text,
        };
        refresh();
      }
    }

    function refresh() {
      _.setContents(Breadcrumbs.items, trail());
    }

    function trail() {
      var current = $state.current || {};
      var parts = (current.name || '').split('.');
      var items = [];

      if (parts[0] !== ROOT || parts.length < 2 || current.abstract) {
        return items;
      }

      if (parts.length > 2) {
        add(items, section(parts));
      }

      for (var depth = 3; depth < parts.length; depth++) {
        add(items, ancestor(parts.slice(0, depth).join('.'), current));
      }

      add(items, {
        text: (ownParams(current).length && savedName(current)) || current.title,
      });

      return items;
    }

    function add(items, crumb) {
      if (crumb && (crumb.text || crumb.translate)) {
        items.push(crumb);
      }
    }

    /**
     * The side menu section the page belongs to.
     */
    function section(parts) {
      var id = parts[1];
      var isPackage = id === PACKAGES;
      var prefix = parts.slice(0, isPackage ? 3 : 2).join('.') + '.';
      var group = _.find(Nav.items, function (group) {
        return group.id === id;
      }) || _.find(Nav.items, function (group) {
        return _.some(group.submenu, function (item) {
          return _.startsWith(item.options.sref, prefix);
        });
      });

      if (group && (group.options.translate || group.options.text)) {
        return {
          translate: group.options.translate,
          text: group.options.text,
        };
      }

      return isPackage && parts[2] ? {
        text: _.startCase(parts[2]),
      } : null;
    }

    function ancestor(name, current) {
      var state = get(name);

      if (!state) {
        return null;
      }

      if (ownParams(state).length) {
        var text = savedName(state);

        return text ? {
          text: text,
          href: href(firstChild(name, RECORD_STATES), current),
        } : null;
      }

      if (!state.abstract) {
        return {
          text: state.title,
          href: href(state, current),
        };
      }

      var index = firstChild(name, INDEX_STATES);

      if (index && index.name === current.name) {
        return null;
      }

      return index && index.title ? {
        text: index.title,
        href: href(index, current),
      } : {
        text: state.title,
      };
    }

    function href(state, current) {
      return state && state.name !== current.name ? $state.href(state.name) : null;
    }

    function firstChild(name, children) {
      for (var i = 0; i < children.length; i++) {
        var state = get(name + '.' + children[i]);

        if (state && !state.abstract) {
          return state;
        }
      }

      return null;
    }

    /**
     * The deepest state of the current page that takes a URL parameter of its
     * own, which is the state the page's record belongs to.
     */
    function recordState() {
      var parts = ($state.current.name || '').split('.');

      for (var depth = parts.length; depth > 1; depth--) {
        var state = get(parts.slice(0, depth).join('.'));
        var params = state ? ownParams(state) : [];

        if (params.length) {
          return {
            name: state.name,
            key: key(state),
            id: $state.params[params[params.length - 1]],
          };
        }
      }

      return null;
    }

    function savedName(state) {
      var saved = names[state.name];

      return saved && saved.key === key(state) ? saved.text : null;
    }

    function key(state) {
      return state.name + '|' + _.map(ownParams(state), function (param) {
        return $state.params[param];
      }).join('|');
    }

    /**
     * Names of the path parameters in the state's own URL ("/:id" => ["id"]).
     */
    function ownParams(state) {
      var path = String(state.url || '').split('?')[0];
      var pattern = /[:{]\s*([\w.\-\[\]]+)/g;
      var params = [];
      var match;

      while ((match = pattern.exec(path))) {
        params.push(match[1]);
      }

      return params;
    }

    function nameOf(data) {
      var field = _.find(RECORD_FIELDS, function (field) {
        return data && (_.isString(data[field]) || _.isNumber(data[field])) && data[field] !== '';
      });

      return field ? String(data[field]) : null;
    }

    function get(name) {
      try {
        return $state.get(name) || null;
      } catch (e) {
        return null;
      }
    }
  }
})();
