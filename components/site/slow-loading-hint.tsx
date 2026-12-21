const hideAfterLoad = `
  window.addEventListener("load", function () {
    var hint = document.getElementById("initial-load-hint");
    if (hint) hint.hidden = true;
  }, { once: true });
`;

export function SlowLoadingHint({ initial = false }: { initial?: boolean }) {
  return (
    <>
      {initial && <script dangerouslySetInnerHTML={{ __html: hideAfterLoad }} />}
      <p
        id={initial ? "initial-load-hint" : undefined}
        suppressHydrationWarning={initial}
        role={initial ? "status" : undefined}
        className="slow-loading-hint"
      >
        Если у вас включён VPN, попробуйте отключить его для стабильной загрузки сайта.
      </p>
    </>
  );
}
