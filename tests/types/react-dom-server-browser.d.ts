// React DOM 19.0 publishes `react-dom/server.browser`, the web-streams renderer
// the hydration test needs in Node, but the 19.0 type package declares it
// only as part of `react-dom/server`. The same declaration, under the name the
// test imports, so it compiles against every React 19 type package.
declare module 'react-dom/server.browser' {
  export { renderToReadableStream } from 'react-dom/server';
}
