declare module '*.txt?raw' {
    // The ?raw import form exposes a text file as a string.
    const content: string
    export default content
}
