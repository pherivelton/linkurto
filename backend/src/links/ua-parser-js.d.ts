// A versão 1 vem sem tipos. Só o que o projeto usa.
declare module 'ua-parser-js' {
  export default class UAParser {
    constructor(userAgent: string);
    getDevice(): { vendor?: string; model?: string; type?: string };
    getOS(): { name?: string; version?: string };
    getBrowser(): { name?: string; major?: string };
  }
}
