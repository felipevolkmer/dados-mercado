// O Metro não resolve bem o "tslib" usado pelo pacote; o arquivo único da própria pdf-lib já traz tudo.
declare module 'pdf-lib/dist/pdf-lib.esm.js' {
  export * from 'pdf-lib';
}
