d3.json("algeria.json").then(topoData => {
  const arcs = topoData.arcs;
  const transform = topoData.transform;

  const toCoordinates = (arc) => {
    let [x, y] = [0, 0];
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [
        x * transform.scale[0] + transform.translate[0],
        y * transform.scale[1] + transform.translate[1]
      ];
    });
  };

  const coordinates = arcs.map(toCoordinates);

  const geometries = topoData.objects.countries?.geometries || topoData.objects.regions.geometries;

  // ---------- 1. Qui utilise chaque arc ? ----------
  // Un arc negatif -k-1 est l'arc k parcouru a l'envers -> ~a le remet a l'index k
  const arcOwners = arcs.map(() => new Set());
  geometries.forEach((geometry, regionIndex) => {
    geometry.arcs.flat(Infinity).forEach(a => {
      arcOwners[a < 0 ? ~a : a].add(regionIndex);
    });
  });

  // ---------- 2. Frontieres = arcs partages par 2 regions ----------
  // chaque frontiere relie deux regions voisines : { arc, a, b }
  const borders = [];
  arcOwners.forEach((owners, arcIndex) => {
    if (owners.size === 2) {
      const [a, b] = [...owners];
      borders.push({ arc: arcIndex, a, b });
    }
  });

  // ---------- 3. Coloration : 2 frontieres d'une meme region n'ont jamais la meme couleur ----------
  // (coloration des aretes du graphe des voisins, algorithme glouton)
  const degree = new Map();
  borders.forEach(({ a, b }) => {
    degree.set(a, (degree.get(a) || 0) + 1);
    degree.set(b, (degree.get(b) || 0) + 1);
  });

  const colorsUsedBy = new Map(); // region -> couleurs deja prises par ses frontieres
  const borderColorIndex = {};    // arc -> numero de couleur

  // on commence par les regions qui ont le plus de voisins (les plus contraintes)
  [...borders]
    .sort((p, q) => Math.max(degree.get(q.a), degree.get(q.b)) - Math.max(degree.get(p.a), degree.get(p.b)))
    .forEach(({ arc, a, b }) => {
      const taken = new Set([...(colorsUsedBy.get(a) || []), ...(colorsUsedBy.get(b) || [])]);
      let c = 0;
      while (taken.has(c)) c++;
      borderColorIndex[arc] = c;
      [a, b].forEach(r => {
        if (!colorsUsedBy.has(r)) colorsUsedBy.set(r, new Set());
        colorsUsedBy.get(r).add(c);
      });
    });

  const nbColors = d3.max(Object.values(borderColorIndex)) + 1; // = 8 pour cette carte
  const palette = d3.schemeCategory10.concat(d3.schemeSet3); // assez de couleurs distinctes
  console.log(`${borders.length} frontieres, ${nbColors} couleurs necessaires`);

  // ---------- Dessin ----------
  const width = 900;
  const height = 900;

  const svg = d3
    .select("body")
    .append("svg")
    .attr("width", width)
    .attr("height", height);

  // la carte est ajustee a la zone de dessin
  const projection = d3.geoMercator()
    .fitExtent([[20, 20], [width - 20, height - 20]],
      { type: "MultiLineString", coordinates });

  const lineGenerator = d3.line()
    .x(p => projection(p)[0])
    .y(p => projection(p)[1]);

  svg.selectAll("path")
    .data(coordinates)
    .join("path")
    .attr("d", d => lineGenerator(d))
    .style("fill", "none")
    .style("stroke", (d, i) => i in borderColorIndex ? palette[borderColorIndex[i]] : "black") // noir = frontiere exterieure
    .style("stroke-width", "1.5px");

}).catch(error => {
  console.error("Error loading TopoJSON:", error);
});