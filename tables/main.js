var global_grew_match = []
var urlParams = new URLSearchParams(window.location.search);
var md = new Remarkable();


var app = new Vue({
  el: '#app',
  data: {
    count: {},
    table: "",
    portal: true,
    title: "",
    instance: "",
    alert: "",
    gridApi: null,
    cells: [],
    filter_kind: "rows", // can be "rows" or "cols"
    filter_value: "",
    columns: [],
    display_mode: 0, // 0 -> occurences, 1 -> ratio per sent, 2 -> ration per token

    nb_cols: 0,
    nb_rows: 0,
    nb_filtered_cols: 0,
    nb_filtered_rows: 0,

    collection: "ud_feats",  // "ud_feats", "ud_deps", "sud_deps", "meta"
    features: ["PronType", "Gender", "VerbForm", "NumType", "Animacy", "Mood", "Poss", "NounClass", "Tense", "Reflex", "Number", "Aspect", "Foreign", "Case", "Voice", "Abbr", "Definite", "Typo", "Degree", "Polarity", "Person", "Polite", "Clusivity", "ExtPos", "Deixis", "DeixisRef"],
    ud_deps:["acl","advcl","advmod","amod","appos","_aux","case","cc","ccomp","clf","compound","conj","cop","csubj","dep","det","discourse","dislocated","expl","fixed","flat","goeswith","iobj","list","mark","nmod","nsubj","nummod","obj","obl","orphan","parataxis","punct","reparandum","root","vocative","xcomp"],
    sud_deps:["unk","subj","udep","mod","comp","vocative","dislocated","discourse","appos","det","clf","conj","cc","flat","compound","list","parataxis","orphan","goeswith","reparandum","punct"],
  },
  watch: {
    display_mode: function () {
      this.update_sorting();
      this.refresh_columns();
      this.gridApi.redrawRows();
    },
    filter_value: function() { this.refresh_columns() },
    filter_kind: function() { this.refresh_columns() } 
  },
  methods: {
    update_sorting() {
      this.columns.forEach(c => { 
        c.comparator= (function (v1,v2) {
          let n1 = v1 == undefined ? 0 : v1[app.display_mode];
          let n2 = v2 == undefined ? 0 : v2[app.display_mode];
          return n1 - n2
        });
      });
    },
    // method called both atfer filering changes and display mode change (sorting should be changed)
    refresh_columns(){
      if (app.filter_kind == "rows") {
        const re = new RegExp(this.filter_value, 'i');
        let filtered_rows = this.cells.filter(l => l.treebank.match(re));
        app.nb_filtered_rows = filtered_rows.length
        this.gridApi.setRowData(filtered_rows);
        const cols = new Set()
        filtered_rows.forEach((item, i) => {
          var keys = Object.keys(item);
          keys.forEach(cols.add, cols);
        });
        let filtered_cols = this.columns.filter(l => cols.has(l.field));
        app.nb_filtered_cols = filtered_cols.length
        this.gridApi.setColumnDefs([app.col0()].concat(filtered_cols));
      } else {
        const re = new RegExp(this.filter_value, 'i');
        let filtered_cols = this.columns.filter(function (l) { console.log (l); return l.field.match(re)});
        app.nb_filtered_cols = filtered_cols.length
        const fields = new Set()
        filtered_cols.forEach((item, i) => {
          fields.add(item.field)
        });
        let filtered_rows = this.cells.filter(l => Object.keys(l).some(k => fields.has(k)));
        app.nb_filtered_rows = filtered_rows.length
        this.gridApi.setColumnDefs([app.col0()].concat(filtered_cols));
        this.gridApi.setRowData(filtered_rows);
      }
    },
    cell(data) {
      if (data.colDef.field == "treebank") {
        return `<B>${data.value}</B>`;
      } else {
        let v = "undef"
        if (data.value != undefined) {
          if (this.display_mode == 0) {
            v = data.value[0];
          } else if (this.display_mode == 1) {
            v = data.value[1].toFixed(4)
          } else if (this.display_mode == 2) {
            v = data.value[2].toFixed(6)
          }
          if (global_grew_match[data.colDef.field]["code"] == "__NO_GREW_SYNTAX__") {
            return (`<a class="disabled btn btn-danger btn-sm" onclick='grew_match("${data.data.treebank}","${data.colDef.field}")'>${v}</a>`)
          } else {
            return (`<a class="btn btn-success btn-sm" onclick='grew_match("${data.data.treebank}","${data.colDef.field}")'>${v}</a>`)
          }
        }
      }
    },
    col0() {
      // the top left cell content is build dynamically to show filtered sizes
      const hn = `TB: ${app.nb_filtered_rows}/${app.nb_rows} ••• Cols: ${app.nb_filtered_cols}/${app.nb_cols}`
      return {
        field: "treebank",
        headerName: hn,
        width: 240,
        sortingOrder: ['asc', 'desc', null],
        pinned: "left",
        lockPinned: true,
        cellClass: "lock-pinned"
      }
    }
  }
})

function build_grid(data) {
  app.portal = false;
  app.title = md.render(data.title);
  app.instance = data.instance;
  app.cells = data.cells;
  app.columns = data.columns;
  app.nb_filtered_cols = app.nb_cols = app.columns.length;
  app.nb_filtered_rows = app.nb_rows = app.cells.length;
  app.update_sorting(); // ensure that sorting is done on the right component
  global_grew_match = data.grew_match;
  const gridOptions = {
    columnDefs: [app.col0()].concat(app.columns),
    defaultColDef: {
      width: 150,
      sortable: true,
      sortingOrder: ['desc', 'asc'],
      resizable: true,
      cellRenderer: app.cell,
    },
  };

  const gridDiv = document.querySelector('#myGrid');
  new agGrid.Grid(gridDiv, gridOptions);
  gridOptions.api.setRowData(app.cells);
  app.gridApi = gridOptions.api;
}

function get_before_whitespace(s) {
  index = s.indexOf(' ');
  if (index == -1) {
    return s
  } else {
    return s.slice(0, index)
  }
}

function grew_match(treebank, field) {
  let pattern = global_grew_match[field]["code"];
  let corpus = get_before_whitespace(treebank);
  let instance = app.instance;
  let get_param = "?corpus=" + corpus;
  get_param += "&pattern=" + encodeURIComponent(pattern);
  if (global_grew_match[field]["key"] != undefined) {
    get_param += "&clustering=" + encodeURIComponent(global_grew_match[field]["key"]);
  }
  window.open('https://'+instance+'.grew.fr' + get_param, '_blank');
}

function open_modal() {
  $("#Collections_modal").modal('show');
}

// setup the grid after the page has finished loading
document.addEventListener('DOMContentLoaded', () => {
  $('[data-toggle="tooltip"]').tooltip()

  fetch("count.json")
    .then((response) => response.json())
    .then((data) => {
      app.count = data;
    })
    .catch((error) => {
      console.log("no file count.json");
    });

  let file = urlParams.get('data');
  if (file != null) {
    fetch(file + '.json')
      .then((response) => response.json())
      .then((data) => {
        app.collection = file.split("/")[0];
        app.table = file.split("/")[1];
        build_grid(data);
        let col_filter = urlParams.get('cols');
        if (col_filter != null) {
          app.filter_kind = "cols";
          $('#toggle-state').bootstrapToggle('off');
          app.filter_value = col_filter;
        }
        let row_filter = urlParams.get('rows');
        if (row_filter != null) {
          app.filter_kind = "rows";
          $('#toggle-state').bootstrapToggle('on');
          app.filter_value = row_filter;
        }
      })
      .catch((error) => {
        open_modal()
        app.alert = md.render(`### Cannot find file \`${file}.json\`.`)
      });
  } else {
    $('#Collections_modal').modal({
      backdrop: 'static',
      keyboard: false
    });
  }

  $('#toggle-state').change(function() {
    app.filter_kind = $(this).prop('checked') ? "rows" : "cols";
  })
});