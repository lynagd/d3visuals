const main = (container) => {
  d3.csv('./coffee_analysis.csv')
    .then((raw) => {
    const roastOrder = ['Light', 'Medium-Light', 'Medium', 'Medium-Dark', 'Dark', 'Unknown'];

    // Valeur manquante ou vide -> 'Unknown' 
    const clean = (v) => (v && v.trim() !== '' ? v.trim() : 'Unknown');

    const data = raw.map((d) => ({
      year: clean((d.review_date || '').trim().split(' ').pop()),
      roast: clean(d.roast),
      country: clean(d.loc_country),
    }));

    // Les pays les plus frequents en premier
    const countryCount = d3.rollup(data, (v) => v.length, (d) => d.country);
    const countryRank = (k) => (k === 'Unknown' ? Infinity : -countryCount.get(k));

    // LES 3 NIVEAUX : annee de review > type de rotissage > pays
    // Pour changer l'affichage, il suffit de deplacer / supprimer une ligne ici, rien d'autre.
    const grouped = d3.group(
      data,
      (d) => d.year,    // niveau 1
      //(d) => d.roast,   // niveau 2
      (d) => d.country  // niveau 3
    );

    // Les noms des niveaux sont deduits automatiquement de `grouped` (champ qui correspond a la cle de chaque niveau)
    const groups = [];
    (function walk(m, keys) {
      for (const [k, v] of m) {
        if (v instanceof Map) walk(v, [...keys, k]);
        else groups.push([[...keys, k], v]);
      }
    })(grouped, []);
    const fields = Object.keys(data[0]);
    const names = d3.range(groups[0][0].length).map((i) =>
      fields.find((f) => groups.every(([ks, rows]) => rows.every((r) => r[f] === ks[i]))) ?? `level ${i + 1}`
    );

    // Style de chaque niveau (espaces + tri), choisi selon son nom
    const style = {
      year:    { inner: 6, outer: 0, compare: (a, b) => b.value - a.value },
      roast:   { inner: 4, outer: 4, compare: (a, b) => roastOrder.indexOf(a.data[0]) - roastOrder.indexOf(b.data[0]) },
      country: { inner: 2, outer: 3, compare: (a, b) => countryRank(a.data[0]) - countryRank(b.data[0]) },
    };
    const levels = names.map((name) => ({ name, ...style[name] }));

    const root = d3.hierarchy(
      [undefined, grouped],
      ([, v]) => (v instanceof Map ? Array.from(v) : null)
    ).sum(([, v]) => (Array.isArray(v) ? v.length : 0));

    root.each((node) => {
      if (node.children) node.children.sort(levels[node.depth].compare);
    });

    console.log(data.length, root.value, root.leaves().length);

    // Dimensions
    const width = 1000;
    const height = 640;
    const margin = { top: 50, right: 30, bottom: 30, left: 30 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(container)
                  .selectAll('svg')
                  .data([null])
                  .join('svg')
                  .attr('width', width)
                  .attr('height', height);

    // Treemap : les espaces viennent de la liste `levels`
    d3.treemap()
      .size([innerW, innerH])
      .paddingInner((d) => levels[d.depth]?.inner ?? 0)
      .paddingOuter((d) => levels[d.depth]?.outer ?? 0)
      .round(true)(root);

    // ---- Couleurs facon figure 2.47 ----
    // Teinte = type de torrefaction ; clarte = nombre de cafes (plus fonce = plus de cafes)
    const roastBase = {
      'Light':        '#7d9a2e', // vert olive
      'Medium-Light': '#9b6fa8', // violet
      'Medium':       '#4f7ab5', // bleu
      'Medium-Dark':  '#c9a78c', // beige / sable
      'Dark':         '#8a5a2b', // brun
      'Unknown':      '#9a9a9a', // gris
    };

    const maxLeaf = d3.max(root.leaves(), (d) => d.value);
    const shade = d3.scaleLog().domain([1, maxLeaf]).range([0, 1]).clamp(true);

    // Degrade clair -> fonce pour une couleur de base (cache)
    const shadeCache = {};
    const shadeFor = (base) => {
      if (!shadeCache[base]) {
        const light = d3.interpolateRgb(base, '#ffffff')(0.7);
        const dark  = d3.interpolateRgb(base, '#000000')(0.45);
        shadeCache[base] = d3.interpolateRgb(light, dark);
      }
      return shadeCache[base];
    };

    // Niveau qui donne la teinte : 'roast' s'il existe, sinon le dernier niveau (jamais tout gris)
    const roastDepth = levels.findIndex((l) => l.name === 'roast') + 1;
    const hueDepth = roastDepth > 0 ? roastDepth : levels.length;
    const anc = (d, depth) => d.ancestors().find((a) => a.depth === depth);

    // Sans 'roast' : une couleur par categorie du niveau choisi, les plus frequentes d'abord
    const hueTotals = d3.rollup(
      root.descendants().filter((n) => n.depth === hueDepth),
      (v) => d3.sum(v, (n) => n.value),
      (n) => n.data[0]
    );
    const hueOrder = Array.from(hueTotals).sort((a, b) => b[1] - a[1]).map((d) => d[0]);
    const hueScale = d3.scaleOrdinal().domain(hueOrder).range(d3.schemeTableau10);

    const baseColor = (name) => (roastDepth > 0 ? roastBase[name] ?? roastBase['Unknown'] : hueScale(name));
    const leafColor = (d) => shadeFor(baseColor(anc(d, hueDepth).data[0]))(shade(d.value));

    const pct = (d) => ((d.value / root.value) * 100).toFixed(2);
    const label = (d) => `${d.data[0]}: ${d.value}`;

    // Tooltip sombre
    const tooltip = d3.select('body')
                      .selectAll('.treemap-tooltip')
                      .data([null])
                      .join('div')
                      .attr('class', 'treemap-tooltip')
                      .style('position', 'absolute')
                      .style('pointer-events', 'none')
                      .style('background', 'rgba(60, 45, 45, 0.92)')
                      .style('color', 'white')
                      .style('padding', '6px 10px')
                      .style('border-radius', '6px')
                      .style('font-size', '12px')
                      .style('font-family', 'sans-serif')
                      .style('opacity', 0);

    const g = svg.selectAll('.chart')
                 .data([null])
                 .join('g')
                 .attr('class', 'chart')
                 .attr('transform', `translate(${margin.left}, ${margin.top})`);

    // Cadre au survol : uniquement le niveau survole, jamais le dernier niveau (represente par le fill)
    const showFrame = (d) => {
      const nodes = d.depth < levels.length ? [d] : [];
      g.selectAll('.hover-frame')
       .data(nodes, (n) => n.ancestors().map((a) => a.data[0]).join('/'))
       .join('rect')
       .attr('class', 'hover-frame')
       .attr('x', (n) => n.x0)
       .attr('y', (n) => n.y0)
       .attr('width', (n) => Math.max(0, n.x1 - n.x0))
       .attr('height', (n) => Math.max(0, n.y1 - n.y0))
       .attr('fill', 'none')
       .attr('stroke', '#222')
       .attr('stroke-width', 3)
       .attr('pointer-events', 'none');
    };

    const hideFrame = () => g.selectAll('.hover-frame').remove();

    const hoverEvents = (sel) =>
      sel.on('mouseover', (event, d) => {
           showFrame(d);
           tooltip.style('opacity', 1).html(`${label(d)} (${pct(d)}%)`);
         })
         .on('mousemove', (event) => {
           tooltip.style('left', `${event.pageX + 14}px`)
                  .style('top', `${event.pageY - 10}px`);
         })
         .on('mouseout', () => {
           hideFrame();
           tooltip.style('opacity', 0);
         });

    // Zones invisibles pour tous les niveaux sauf les feuilles (survol des espaces entre les cases)
    d3.range(1, levels.length).forEach((depth) => {
      hoverEvents(
        g.selectAll(`.zone-${depth}`)
         .data(root.descendants().filter((d) => d.depth === depth))
         .join('rect')
         .attr('class', `zone-${depth}`)
         .attr('x', (d) => d.x0)
         .attr('y', (d) => d.y0)
         .attr('width', (d) => Math.max(0, d.x1 - d.x0))
         .attr('height', (d) => Math.max(0, d.y1 - d.y0))
         .attr('fill', 'white')
         .attr('fill-opacity', 0)
         .attr('pointer-events', 'all')
      );
    });

    // Feuilles (dernier niveau), sans aucun texte
    hoverEvents(
      g.selectAll('.leaf')
       .data(root.leaves())
       .join('rect')
       .attr('class', 'leaf')
       .attr('x', (d) => d.x0)
       .attr('y', (d) => d.y0)
       .attr('width', (d) => Math.max(0, d.x1 - d.x0))
       .attr('height', (d) => Math.max(0, d.y1 - d.y0))
       .attr('fill', leafColor)
    );

    // Titre genere a partir des niveaux
    svg.selectAll('.title')
       .data([null])
       .join('text')
       .attr('class', 'title')
       .attr('x', width / 2)
       .attr('y', 25)
       .attr('text-anchor', 'middle')
       .attr('font-size', '14px')
       .attr('font-weight', 'bold')
       .text(`Treemap of coffee reviews: ${levels.map((l) => l.name).join(' > ')}`);
  }).catch((err) => {
    console.error(err);
    d3.select(container).html(`<p style="color:#d62728;font-family:sans-serif">
      Erreur : ${err.message}<br>Verifie que le CSV est dans le meme dossier (serveur local) et que D3 est charge.</p>`);
  });
};

const container = document.getElementById('container');
main(container);