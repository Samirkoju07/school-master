from fastapi import APIRouter
from app.engines.ai.schemas import LessonPlanRequest, LessonPlanResponse, FormatMathRequest, FormatMathResponse
from app.engines.auth.deps import CurrentUser
from app.core.config import settings

router = APIRouter()

@router.post("/lesson-plan", response_model=LessonPlanResponse, summary="Generate a lesson plan")
async def generate_lesson_plan(
    request: LessonPlanRequest,
    current_user: CurrentUser,
) -> LessonPlanResponse:
    """Generate a markdown lesson plan for the given subject, topic, and grade level."""
    # If OPENAI_API_KEY is not in settings, return a high-quality mocked string
    api_key = getattr(settings, "OPENAI_API_KEY", None)
    
    if api_key:
        # In a real implementation we would call OpenAI here
        # For now, fallback to the mock since we are building the backend model/schema/routers
        pass

    mock_plan = f"""# Lesson Plan: {request.topic} ({request.subject})
## Grade Level: {request.grade_level}

### Objective
Students will understand the core concepts of {request.topic} and be able to apply them in practical scenarios.

### Materials
- Whiteboard and markers
- Relevant handouts
- Interactive presentation

### Introduction (10 mins)
Engage students with a real-world example related to {request.topic}.

### Main Activity (30 mins)
1. Explain the fundamental principles of {request.topic}.
2. Group discussion on real-world applications.
3. Hands-on exercise to practice the concepts.

### Conclusion (10 mins)
Review key takeaways and assign homework related to {request.subject}.
"""
    return LessonPlanResponse(content=mock_plan)

@router.post("/format-math", response_model=FormatMathResponse, summary="Format raw text to LaTeX")
async def format_math(
    request: FormatMathRequest,
    current_user: CurrentUser,
) -> FormatMathResponse:
    """Format raw math text to LaTeX using AI."""
    api_key = getattr(settings, "OPENAI_API_KEY", None)
    
    if api_key:
        # Real implementation would call OpenAI here
        pass

    return FormatMathResponse(formatted_latex=r"\\int_{0}^{1} x^2 dx")
