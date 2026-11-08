/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    future: { hoverOnlyWhenSupported: true },
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Cairo', 'Tahoma', 'sans-serif'],
            },
        },
    },
    plugins: [],
}