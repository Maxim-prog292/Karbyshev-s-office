/* A transparent touch display applied to the room-facing side of the glass.
   The PNGs are made by prepare_cabinet_screen.py from the same captions and bounds. */
window.createCabinetScreen = function ({ T, cabinet, texture, width, height, z }) {
  const entries = [
    {"label":"Награды СССР","title":"Награды и знаки","category":"Советская эпоха","description":"Орден и медаль отмечали заслуги награждённого. Нагрудные знаки могли обозначать профессию, квалификацию или участие в организации."},
    {"label":"Фуражка","title":"Офицерская фуражка","category":"Советская эпоха","description":"Фуражка входила в комплект военной формы. На изображении хорошо видны околыш с эмблемой, кант и жёсткий козырёк."},
    {"label":"Теодолит","title":"Теодолит","category":"Геодезические инструменты","description":"Теодолит измеряет горизонтальные и вертикальные углы. При разбивке моста геодезист с его помощью переносил направление оси с чертежа на местность."},
    {"label":"Нивелир","title":"Оптический нивелир","category":"Геодезические инструменты","description":"Нивелир позволяет сравнить высоты двух точек. Наблюдатель смотрит в трубу и снимает отсчёты по рейке, которую последовательно ставят в этих точках."},
    {"label":"Готовальня","title":"Чертёжная готовальня","category":"Чертёжные инструменты","description":"В футляре хранили циркули и другие чертёжные принадлежности. С их помощью откладывали расстояния в масштабе и вычерчивали дуги на планах."},
    {"label":"Компас и рулетка","title":"Компас и рулетка","category":"Полевые измерения","description":"Компас помогал определить направление на местности. Рулеткой измеряли расстояния, а результаты обмеров переносили в полевой журнал."}
  ];
  // Source-image pixels, measured from its top left. The detail card opens
  // on the other leaf so the selected item stays in full view.
  const layout = {"width":1600,"height":1264,"column":800,"cardX":32,"cardY":170,"cardWidth":736,"cardBottom":1094,"closeRight":711,"closeWidth":198,"closeTop":197,"closeBottom":276,"navY":971,"navBottom":1058,"prevLeft":62,"prevRight":330,"nextLeft":365,"nextRight":710};
  const idleKey = 'cabinet_index';
  const material = new T.MeshBasicMaterial({
    map: texture(idleKey), transparent: true, depthWrite: false, toneMapped: false
  });
  material.name = 'Transparent cabinet touch display';
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material);
  mesh.name = 'Cabinet interactive glass screen';
  mesh.position.set(0, 1.17, z);
  mesh.renderOrder = 5;
  mesh.userData = { action: 'cabinet', pngAsset: idleKey, selectedIndex: -1 };
  cabinet.add(mesh);

  let selected = -1;
  function show(index) {
    selected = index;
    const key = index === -1 ? idleKey : 'cabinet_item_' + (index + 1);
    material.map = texture(key);
    mesh.userData.pngAsset = key;
    mesh.userData.selectedIndex = index;
  }
  function select(index) {
    if (Number.isInteger(index) && index >= 0 && index < entries.length) show(index);
  }
  function close() { show(-1); }
  function next() { select((selected + 1) % entries.length); }
  function previous() { select(selected <= 0 ? entries.length - 1 : selected - 1); }

  function handleHit(hit) {
    if (!hit || hit.object !== mesh || !hit.uv) return false;
    const x = hit.uv.x * layout.width, y = (1 - hit.uv.y) * layout.height;
    const column = x < layout.column ? 0 : 1;
    const localX = x - column * layout.column;
    if (selected !== -1 && column !== selected % 2 &&
        localX >= layout.cardX && localX <= layout.cardX + layout.cardWidth &&
        y >= layout.cardY && y <= layout.cardBottom) {
      if (y >= layout.closeTop && y <= layout.closeBottom &&
          localX >= layout.closeRight - layout.closeWidth && localX <= layout.closeRight) close();
      else if (y >= layout.navY && y <= layout.navBottom) {
        if (localX >= layout.prevLeft && localX <= layout.prevRight) previous();
        if (localX >= layout.nextLeft && localX <= layout.nextRight) next();
      }
      return true;
    }
    const row = Math.min(2, Math.floor(y / (layout.height / 3)));
    const index = row * 2 + column;
    if (selected === index) close();
    else select(index);
    return true;
  }
  return { entries, targets: [mesh], handleHit, select, close, next, previous, get selectedIndex() { return selected; } };
};
