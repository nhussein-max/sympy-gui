# SymPy Equation GUI

A web-based graphical user interface for building and evaluating mathematical equations using SymPy, with drag-and-drop functionality and LaTeX rendering.

## Features

- **Drag-and-Drop Equation Builder**: Visual equation construction with intuitive symbol palette
- **LaTeX Rendering**: Beautiful mathematical notation display using MathJax
- **SymPy Integration**: Powerful symbolic mathematics evaluation and simplification
- **Real-time Feedback**: Instant visual feedback during equation building
- **User-Defined Functions**: Create and manage custom mathematical functions
- **Algebra & Trigonometry**: Support for algebraic and trigonometric operations

## Project Structure

```
sympy-gui/
├── backend/                 # FastAPI server
│   ├── main.py             # FastAPI application
│   ├── models.py           # Pydantic data models
│   ├── equation_parser.py  # Convert visual equations to SymPy
│   ├── sympy_evaluator.py  # Safe SymPy execution
│   ├── function_manager.py # User-defined functions
│   └── requirements.txt    # Python dependencies
├── frontend/                # HTML/JavaScript client
│   ├── index.html          # Main HTML page
│   ├── styles.css          # CSS styles
│   ├── app.js              # Main application logic
│   ├── api.js              # Backend communication
│   ├── models.js           # Frontend data models
│   ├── canvas.js           # Equation canvas component
│   ├── palette.js          # Symbol palette component
│   ├── dragdrop.js         # Drag-and-drop functionality
│   ├── renderer.js         # Math rendering utilities
│   └── functions.js        # User-defined functions UI
├── run_dev.py              # Development server script
└── README.md               # This file
```

## Quick Start

### Prerequisites

- Python 3.8+
- Modern web browser with JavaScript enabled

### Installation

1. **Clone or download the project**
   ```bash
   git clone <repository-url>
   cd sympy-gui
   ```

2. **Set up the backend**
   ```bash
   cd backend
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **Run the development servers**
   ```bash
   cd ..  # Back to project root
   python run_dev.py
   ```

4. **Open your browser**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API docs: http://localhost:8000/docs

## Usage

### Building Equations

1. **Select symbols** from the palette on the left
2. **Drag and drop** symbols onto the equation canvas
3. **Arrange symbols** to build your mathematical expression
4. **Use operators** (+, -, ×, ÷, ^, =) to combine terms
5. **Add functions** (sin, cos, tan, √) and brackets as needed

### Evaluating Equations

1. **Click "Evaluate"** to compute the result
2. **Enter variable values** if your equation contains variables (x, y, z, etc.)
3. **View results** in LaTeX format with symbolic or numerical output

### User-Defined Functions

1. **Press Ctrl+F** to open the function definition modal
2. **Enter function name, arguments, and expression**
3. **Save the function** to add it to your symbol palette
4. **Use the function** in your equations like any built-in function

## Keyboard Shortcuts

- **Ctrl+Z**: Undo last action
- **Ctrl+Y**: Redo last action
- **Ctrl+Enter**: Evaluate equation
- **Ctrl+L**: Clear canvas
- **Ctrl+F**: Define new function

## API Endpoints

The backend provides the following REST API endpoints:

- `POST /api/equations/convert` - Convert visual equation to SymPy code
- `POST /api/equations/evaluate` - Execute equation with variable values
- `POST /api/equations/simplify` - Apply algebraic simplifications
- `POST /api/equations/validate` - Check equation syntax validity
- `POST /api/functions/define` - Create user-defined functions
- `GET /api/functions/list` - Get available functions
- `DELETE /api/functions/{name}` - Delete a user-defined function

## Technical Details

### Backend

- **Framework**: FastAPI with async support
- **Math Engine**: SymPy 1.12 for symbolic mathematics
- **Data Validation**: Pydantic 2.x models
- **Server**: Uvicorn with auto-reload for development

### Frontend

- **Core**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Math Rendering**: MathJax 3.x for LaTeX display
- **Architecture**: Component-based with event-driven communication
- **No build tools**: Direct file serving for simplicity

### Equation Representation

Equations are represented as tree structures:

```javascript
{
  type: "operator",
  value: "+",
  children: [
    { type: "symbol", value: "x" },
    { type: "symbol", value: "2" }
  ]
}
```

This structure allows for:
- Easy conversion to SymPy Python code
- Visual rendering with proper operator precedence
- Drag-and-drop manipulation
- Syntax validation

## Development

### Project Phases

The implementation follows a phased approach:

1. **Phase 1**: Project setup and basic servers ✓
2. **Phase 2**: Backend core (API, models, parsing) ✓
3. **Phase 3**: Frontend canvas and drag-drop
4. **Phase 4**: Symbol system and expression building
5. **Phase 5**: Integration and advanced features
6. **Phase 6**: Testing and polish

### Adding New Features

1. **Backend**: Add new endpoints in `main.py`, implement logic in appropriate modules
2. **Frontend**: Add components in separate JS files, integrate in `app.js`
3. **Symbols**: Add to `SYMBOL_DEFINITIONS` in `models.js`
4. **Styling**: Modify `styles.css` for visual changes

### Testing

- **Manual Testing**: Use the web interface to test functionality
- **API Testing**: Use the interactive API docs at `/docs`
- **Unit Tests**: Add tests for individual components as needed

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source. See LICENSE file for details.

## Troubleshooting

### Backend Issues
- Ensure virtual environment is activated
- Check that all dependencies are installed
- Verify port 8000 is not in use

### Frontend Issues
- Ensure MathJax CDN is accessible
- Check browser console for JavaScript errors
- Verify port 3000 is available

### Common Problems
- **Drag and drop not working**: Check browser compatibility
- **Equations not rendering**: Ensure MathJax loaded properly
- **API calls failing**: Verify backend server is running

## Future Enhancements

- [ ] Copy/paste equations between instances
- [ ] Equation templates library
- [ ] Advanced function plotting
- [ ] Collaborative editing
- [ ] Mobile-responsive design
- [ ] Keyboard-only equation input
- [ ] Export equations to various formats
- [ ] Equation history and favorites
- [ ] Step-by-step solution display
- [ ] Integration with external math tools
