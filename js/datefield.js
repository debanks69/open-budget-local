// Date field with 4 choices on one line: today, yesterday, the day before,
// other (month grid of days). It replaces <input type="date"> (class-less,
// plain script, no import) so the iOS native calendar never opens: it
// came out of the screen in the Home Screen app.
//
// Markup: <div class="field"><span class="field-label">Date</span>
//           <input type="date" name="date" value="2026-11-16"></div>
// The input becomes a hidden input with the same name and value. Same file
// in the server app (static/datefield.js) and in the local app
// (js/datefield.js): a test checks that they stay identical.

(function () {
  var MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre"];
  var DAYS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function daysAgo(n) {
    var d = new Date();
    return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n));
  }
  var SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  // "5 déc." in the current year, "5 déc. 25" otherwise: short enough for a button.
  function frShort(value) {
    var year = value.slice(0, 4);
    var text = Number(value.slice(8, 10)) + " " + SHORT[Number(value.slice(5, 7)) - 1];
    return year === String(new Date().getFullYear()) ? text : text + " " + year.slice(2);
  }

  function build(input) {
    var hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = input.name;
    hidden.value = input.value || daysAgo(0);

    var root = document.createElement("div");
    root.className = "date-field";
    var row = document.createElement("div");
    row.className = "date-quick";
    var panel = document.createElement("div");
    panel.className = "date-panel";
    panel.hidden = true;
    root.appendChild(hidden);
    root.appendChild(row);
    root.appendChild(panel);

    var choices = [
      { label: "Aujourd'hui", value: daysAgo(0) },
      { label: "Hier", value: daysAgo(1) },
      { label: "Avant-hier", value: daysAgo(2) },
    ];
    var view = hidden.value.slice(0, 7); // month shown in the panel
    var panelOpen = !choices.some(function (c) { return c.value === hidden.value; });

    function setValue(value) {
      hidden.value = value;
      hidden.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function renderRow() {
      row.textContent = "";
      var isOther = !choices.some(function (c) { return c.value === hidden.value; });
      choices.forEach(function (c) {
        row.appendChild(button(c.label, hidden.value === c.value, function () {
          panelOpen = false;
          setValue(c.value);
          render();
        }));
      });
      var other = button(isOther ? frShort(hidden.value) : "Autre", isOther, function () {
        panelOpen = !panelOpen;
        view = hidden.value.slice(0, 7);
        render();
      });
      other.setAttribute("aria-expanded", panelOpen ? "true" : "false");
      row.appendChild(other);
    }

    function button(label, active, onClick) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-pressed", active ? "true" : "false");
      b.addEventListener("click", onClick);
      return b;
    }

    function renderPanel() {
      panel.hidden = !panelOpen;
      panel.textContent = "";
      if (!panelOpen) return;
      var year = Number(view.slice(0, 4));
      var month = Number(view.slice(5, 7)) - 1;

      var head = document.createElement("div");
      head.className = "date-head";
      var title = document.createElement("strong");
      title.textContent = MONTHS[month] + " " + year;
      [["‹", -1, "Mois précédent"], ["›", 1, "Mois suivant"]].forEach(function (nav, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = nav[0];
        b.setAttribute("aria-label", nav[2]);
        b.addEventListener("click", function () {
          var d = new Date(year, month + nav[1], 1);
          view = d.getFullYear() + "-" + pad(d.getMonth() + 1);
          renderPanel();
        });
        if (i === 0) head.appendChild(b);
        else { head.appendChild(title); head.appendChild(b); }
      });
      panel.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "date-grid";
      DAYS.forEach(function (name) {
        var s = document.createElement("span");
        s.className = "date-dow";
        s.textContent = name;
        grid.appendChild(s);
      });
      var offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
      for (var i = 0; i < offset; i += 1) grid.appendChild(document.createElement("span"));
      var count = new Date(year, month + 1, 0).getDate();
      var today = daysAgo(0);
      for (var day = 1; day <= count; day += 1) {
        (function (n) {
          var value = year + "-" + pad(month + 1) + "-" + pad(n);
          var b = button(String(n), value === hidden.value, function () {
            panelOpen = false;
            setValue(value);
            render();
          });
          if (value === today) b.className = "now";
          grid.appendChild(b);
        })(day);
      }
      panel.appendChild(grid);
    }

    function render() { renderRow(); renderPanel(); }
    render();
    return root;
  }

  function enhance(root) {
    (root || document).querySelectorAll("input[type=date]").forEach(function (input) {
      input.replaceWith(build(input));
    });
  }

  window.enhanceDateFields = enhance;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { enhance(); });
  else enhance();
})();
