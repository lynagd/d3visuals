// Carte de l'Algérie par régions (D3 + topojson-client)

// couleurs par défaut (modifiables avec la légende)
const regionColors = {
  "Nord-Ouest": "#c9a24d",
  "Nord-Est": "#4f9a8f",
  "Sud-Ouest": "#b5829a",
  "Sud-Est": "#6b9bd2"
};

// wilaya (NAME_1) -> région
const regionOfName = {};
const assign = (region, names) => names.forEach((n) => (regionOfName[n] = region));

assign("Nord-Ouest", [
  "Aïn Defla", "Aïn Témouchent", "Alger", "Blida", "Boumerdès", "Bouira",
  "Chlef", "Djelfa", "Médéa", "Mascara", "Mostaganem", "Oran", "Relizane",
  "Saïda", "Sidi Bel Abbès", "Tiaret", "Tipaza", "Tissemsilt", "Tlemcen",
  "Tizi Ouzou", "M'Sila"
]);
assign("Nord-Est", [
  "Annaba", "Batna", "Béjaïa", "Bordj Bou Arréridj", "Constantine", "El Tarf",
  "Guelma", "Jijel", "Khenchela", "Mila", "Oum el Bouaghi", "Sétif", "Skikda",
  "Souk Ahras", "Tébessa"
]);
assign("Sud-Ouest", [
  "Adrar", "Béchar", "El Bayadh", "Ghardaïa", "Laghouat", "Naâma",
  "Tamanghasset", "Tindouf"
]);
assign("Sud-Est", ["Biskra", "El Oued", "Illizi", "Ouargla"]);

const regionOf = (feature) => regionOfName[feature.properties.NAME_1];

const main = (container) => {
  const width = container.clientWidth;
  const height = container.clientHeight;

  const svg = d3
    .select(container)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`);

  const tooltip = d3.select("#tooltip");

  d3.json("algeria.json").then((topojsonData) => {
    const obj = topojsonData.objects.countries;
    const geojsonData = topojson.feature(topojsonData, obj);

    const margin = 30;
    const projection = d3
      .geoMercator()
      .fitExtent(
        [[margin, margin], [width - margin, height - margin]],
        geojsonData
      );
    const path = d3.geoPath().projection(projection);

    // 1. wilayas colorées selon leur région
    svg
      .append("g")
      .selectAll("path")
      .data(geojsonData.features)
      .enter()
      .append("path")
      .attr("class", "wilaya")
      .attr("d", path)
      .attr("fill", (d) => regionColors[regionOf(d)] || "#ccc")
      .attr("data-region", (d) => regionOf(d))
      .on("mousemove", (event, d) => {
        tooltip
          .style("display", "block")
          .style("left", event.pageX + 12 + "px")
          .style("top", event.pageY + 12 + "px")
          .html(`<b>${d.properties.NAME_1}</b><br>${regionOf(d)}`);
      })
      .on("mouseleave", () => tooltip.style("display", "none"));

    // 2. limites entre régions (trait plus visible)
    const byName = (g) => regionOfName[g.properties.NAME_1];
    const geomRegion = (g) => regionOfName[g.properties.NAME_1];
    svg
      .append("path")
      .datum(
        topojson.mesh(
          topojsonData,
          obj,
          (a, b) => a !== b && geomRegion(a) !== geomRegion(b)
        )
      )
      .attr("d", path)
      .attr("fill", "none")
      .attr("stroke", "#fff")
      .attr("stroke-width", 1.8)
      .style("pointer-events", "none");

    // 3. contour extérieur foncé
    svg
      .append("path")
      .datum(topojson.mesh(topojsonData, obj, (a, b) => a === b))
      .attr("d", path)
      .attr("fill", "none")
      .attr("stroke", "#2b2b3a")
      .attr("stroke-width", 1.6)
      .attr("stroke-linejoin", "round")
      .style("pointer-events", "none");

    // 4. légende avec sélecteur de couleur
    const legend = d3.select("#legend");
    Object.keys(regionColors).forEach((region) => {
      const item = legend.append("div").attr("class", "item");
      item
        .append("input")
        .attr("type", "color")
        .attr("value", regionColors[region])
        .on("input", function () {
          regionColors[region] = this.value;
          svg
            .selectAll("path.wilaya")
            .filter((d) => regionOf(d) === region)
            .attr("fill", this.value);
        });
      item.append("span").text(region);
    });

    // vérification : wilayas sans région
    const missing = geojsonData.features
      .filter((d) => !regionOf(d))
      .map((d) => d.properties.NAME_1);
    if (missing.length) console.warn("Wilayas sans région :", missing);
  });
};

main(document.getElementById("map"));